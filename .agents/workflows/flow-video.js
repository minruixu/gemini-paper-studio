export const meta = {
  name: 'flow-video',
  description: "Generate AI video shots on the user's Google Flow plan (Veo 3.1 / Omni) via gflow-cli: shot list + exact quotes (no spend) → after approval, one shot at a time with contact-sheet check → case record",
  whenToUse: 'User wants AI-generated shots / B-roll from their Google AI Ultra plan ("用 Flow / Veo / Gemini 生成视频"). args: { project: "my-shots", brief?: "…", shots?: [{ id?, prompt, image?, end?, refs?, aspect?, model?, duration?, resolution? }], aspect?: "16:9", model?: "omni-1.2-flash", duration?: 4, resolution?: "360p", maxCredits?: 30, totalCap?: 200, approve?: false }. approve:false (default) = plan + quotes only, nothing spent; show the plan, and rerun with approve:true only after the user says 通过. Worked example: assets/flow/example-coffee-desk/.',
  phases: [
    { title: 'Plan', detail: 'session + balance, shot list (from brief or shots), exact per-shot quotes via fv.sh quote (no spend)' },
    { title: 'Generate', detail: 'one shot at a time: fv.sh with the quoted cap, contact sheet, look and score; one retry only when not charged' },
    { title: 'Record', detail: 'assets/flow/<project>/README.md + shots.json: prompts, commands, credits, files, verdicts' },
  ],
}

// ---------------------------------------------------------------------------------------------------------------
// flow-video — AI shots from the user's Google Flow credits (gflow-cli, see .agents/skills/flow-video/SKILL.md).
// Plan only (default, spends nothing):  Workflow({ name: 'flow-video', args: { project: 'coffee', brief: '…' } })
// Generate after the user approved:     Workflow({ name: 'flow-video', args: { project: 'coffee', approve: true } })
//   With approve:true and no brief/shots, the shot list is read back from assets/flow/<project>/shots.json.
// Output: assets/flow/<project>/sNN.mp4, shots.json, README.md · contact sheets previews/flow/<project>/sNN.png
// One shot at a time on purpose (Flow pacing, account safety, the user's one-video-at-a-time rule).
// ---------------------------------------------------------------------------------------------------------------
const A = args || {}
if (!A.project || !/^[a-z0-9][a-z0-9-]*$/.test(A.project)) throw new Error('flow-video needs args.project: a lowercase-dash folder name under assets/flow/')
const APPROVED = A.approve === true
if (!APPROVED && !A.brief && !(A.shots && A.shots.length)) throw new Error('flow-video needs args.brief or args.shots (or approve:true to run a saved shots.json)')
const P = A.project
const DIR = `assets/flow/${P}`
const PREV = `previews/flow/${P}`
const FLOWPROJ = A.flowProject || process.env.FLOW_PROJECT_ID || '<YOUR_FLOW_PROJECT_ID>'
const DEF = { aspect: A.aspect || '16:9', model: A.model || 'omni-1.2-flash', duration: A.duration ?? 4, resolution: A.resolution ?? '360p' }
const CAP = A.maxCredits ?? 30
const TOTAL = A.totalCap ?? 200
const MAXSHOTS = 8

const S = (props, req) => ({ type: 'object', properties: props, required: req })
const str = { type: 'string' }, num = { type: 'number' }, bool = { type: 'boolean' }, strs = { type: 'array', items: str }
const SHOT = S({
  id: { ...str, description: 's01, s02, …' },
  mode: { type: 'string', enum: ['t2v', 'i2v', 'r2v'] },
  prompt: str, purpose: { ...str, description: 'what this shot is for, one line, Chinese' },
  image: str, end: str, refs: strs,
  aspect: str, model: str, duration: num, resolution: str,
  args: { ...str, description: 'the exact fv.sh arguments after "video", without --project / --max-credits / --out-file / --json' },
  quoted: { type: ['number', 'null'] }, quote_note: str,
}, ['id', 'mode', 'prompt', 'args', 'quoted'])
const PLAN = S({
  needs_login: bool, balance: { type: ['number', 'null'] },
  shots: { type: 'array', items: SHOT },
  total_quoted: num, notes: str,
}, ['needs_login', 'shots', 'total_quoted'])
const GEN = S({
  id: str, ok: bool, needs_login: bool,
  file: str, sheet: str, media_id: str,
  credits: { ...num, description: 'quoted_credits from the gflow JSON, 0 if nothing was charged' },
  charged: { type: 'string', enum: ['yes', 'no', 'maybe'] },
  width: num, height: num, seconds: num,
  score: { ...num, description: '1–5 match with the prompt' },
  issues: strs, command: str, notes: str,
}, ['id', 'ok', 'charged', 'credits'])
const REC = S({ readme: str, total_credits: num, keep: strs, reshoot: strs }, ['readme', 'total_credits'])

const RULES = `规矩（细节见 .agents/skills/flow-video/SKILL.md，先读它）：
- 只通过 scripts/flowvideo/fv.sh 调用 gflow。绝不自己用 Chrome、Playwright 或任何浏览器打开 ~/Library/Application Support/gflow-cli/profile_*，会弄坏登录。
- 登录失效时（exit 3 或 31、"No sign-in detected"、页面跳到 flow.google.com/about）不要尝试登录，直接返回 needs_login=true。登录只能由用户在弹窗里完成。
- 每个 gflow 错误都带 charged: yes|no|maybe 字段，照实返回。输出和文件里不写邮箱。
- 所有命令都加 --project ${FLOWPROJ}，用固定的 Flow 项目。
- 一次只跑一条 gflow 命令，不要并行。`

// ---------------------------------------------------------------- Plan
phase('Plan')
const given = (A.shots || []).slice(0, MAXSHOTS)
if ((A.shots || []).length > MAXSHOTS) log(`只取前 ${MAXSHOTS} 个镜头，其余 ${(A.shots || []).length - MAXSHOTS} 个本轮不做`)
const source = given.length
  ? `用户给的镜头（缺的字段用默认值 ${JSON.stringify(DEF)}）：\n${JSON.stringify(given, null, 1)}\n照用。只有提示词不清楚时才改写（英文，写清主体、动作、运镜、光线、景别、风格），改了什么写进 notes。`
  : A.brief
    ? `用户的需求（brief）：\n${A.brief}\n据此写 1–${MAXSHOTS} 个镜头，每个镜头一个画面意图。提示词用英文，写清主体、动作、运镜、光线、景别、风格。默认值 ${JSON.stringify(DEF)}。`
    : `没有给新镜头：读取 ${DIR}/shots.json 里已批准的镜头表照用（不要改提示词）。文件不存在就返回空 shots，并在 notes 里说明。`
const plan = await agent(`你是 Flow 视频生成的策划，项目文件夹是 ${DIR}（没有就新建）。
${RULES}

1. 运行 \`scripts/flowvideo/fv.sh auth status\` 和 \`scripts/flowvideo/fv.sh credits user\`，拿到额度余额。登录失效就停下，返回 needs_login=true。
2. 定镜头表。${source}
   - id 依次为 s01、s02…。mode 按输入定：有 image 就是 i2v（再有 end 就是首尾帧）；有 refs 就是 r2v；都没有就是 t2v。
   - 模型约束：veo-lite 时长 4/6/8 秒，不能加 --resolution；omni-1.2-flash 时长 3–15 秒（带尾帧时最多 10 秒），--resolution 可选 360p|720p。比例只有 16:9 和 9:16。不要用 12-05 下线的 veo-fast、veo-quality、omni-flash。
   - args 字段写 "video" 之后的完整参数，例如 \`t2v "<prompt>" --model omni-1.2-flash --duration 4 --resolution 360p --aspect 16:9\`、\`i2v -i <首帧> -e <尾帧> "<prompt>" --model omni-1.2-flash --duration 6 --aspect 9:16\`、\`r2v "<prompt>" --ref a.png --ref b.png --model omni-1.2-flash --aspect 16:9\`。本地图片路径必须真实存在。
3. 逐个镜头拿精确报价，不花额度：\`scripts/flowvideo/fv.sh quote video <args> --project ${FLOWPROJ}\`，会打印 quoted=N charged=no。拿不到报价时 quoted=null，quote_note 写原因。如果输出出现 "WARNING generated"，立刻停下，在 notes 里报告。
4. 把镜头表（含 quoted）写到 ${DIR}/shots.json，再返回结构化结果。total_quoted 是所有已知报价之和。`, { label: 'plan', phase: 'Plan', schema: PLAN })

if (!plan) throw new Error('plan agent failed')
if (plan.needs_login) return { status: 'needs_login', note: 'Flow 登录失效：后台运行 scripts/flowvideo/fv.sh auth login --profile <id> --browser chrome，请用户在弹窗里登录，然后重跑。', plan }
const shots = (plan.shots || []).slice(0, MAXSHOTS)
log(`镜头 ${shots.length} 个 · 报价合计 ${plan.total_quoted} 额度 · 余额 ${plan.balance}`)
if (!shots.length) return { status: 'no_shots', plan }
if (!APPROVED) return { status: 'awaiting_approval', note: `计划和报价都在 ${DIR}/shots.json，什么都没花。给用户看镜头表和报价；用户说"通过"后，用 approve:true 重跑（不带 brief/shots，就会读这份 shots.json）。`, plan }
if (plan.total_quoted > TOTAL) return { status: 'over_total_cap', note: `报价合计 ${plan.total_quoted} 超过 totalCap ${TOTAL}，没有生成。`, plan }

// ---------------------------------------------------------------- Generate (sequential)
phase('Generate')
const results = []
let spent = 0
for (const s of shots) {
  const cap = s.quoted ?? CAP
  if (spent + cap > TOTAL) { log(`${s.id} 跳过：再花 ${cap} 会超过 totalCap ${TOTAL}`); results.push({ id: s.id, ok: false, charged: 'no', credits: 0, notes: 'skipped: totalCap' }); continue }
  const r = await agent(`生成镜头 ${s.id}，只做这一条。
${RULES}

镜头：${JSON.stringify(s)}
0. 不覆盖已有素材：先查 ${DIR}/${s.id}.mp4 是否存在。存在就依次用 ${s.id}-v2、${s.id}-v3…里第一个没被占用的名字（下面记作 <name>），接触表也用同一个名字。不存在时 <name> 就是 ${s.id}。
1. 运行：\`scripts/flowvideo/fv.sh video ${s.args} --project ${FLOWPROJ} --max-credits ${cap} --out-file ${DIR}/<name>.mp4 --json\`
   - 失败但 charged=no、而且是可重试的错误（unusual activity、超时、偶发遮挡）时，重跑一次。charged=yes 或 maybe 的失败一律不重试，照实返回。
   - 报价超过上限（exit 45）不要提高上限，返回 ok=false，notes 写新报价。
2. 成功后：用 ffprobe 读出宽、高、时长；运行 \`scripts/flowvideo/sheet.sh ${DIR}/<name>.mp4 ${PREV}/<name>.png 6\`，再用 Read 打开这张接触表亲眼看。
3. 对照提示词打 1–5 分：主体、动作和运镜、光线、风格是否对上；有没有肢体或物体畸形、乱码文字、闪烁、穿帮。issues 写具体问题，没有就留空。
credits 取 gflow JSON 里的 quoted_credits；没扣费时填 0。command 写实际运行的命令。`, { label: `gen:${s.id}`, phase: 'Generate', schema: GEN })
  if (!r) { results.push({ id: s.id, ok: false, charged: 'maybe', credits: 0, notes: 'agent died; check flow-log.tsv and `fv.sh data list videos`' }); continue }
  spent += r.credits || 0
  results.push(r)
  log(`${s.id}: ${r.ok ? `ok · ${r.credits} 额度 · ${r.score ?? '?'}/5` : `失败（charged=${r.charged}）`}`)
  if (r.needs_login) { log('Flow 登录失效，后面的镜头先不做'); break }
}

// ---------------------------------------------------------------- Record
phase('Record')
const rec = await agent(`为 Flow 生成项目 ${P} 写案例记录（中文），不调用 gflow，不花额度。
镜头表：${JSON.stringify(shots)}
生成结果：${JSON.stringify(results)}
1. 把每个镜头的结果字段（file、credits、charged、score、issues、media_id、command）合并进 ${DIR}/shots.json。
2. 写 ${DIR}/README.md：标题、日期（运行 date 取得）、一句话用途；一个镜头表，列出 id、用途、模型/时长/分辨率/比例、额度、得分、文件、接触表（${PREV}/<id>.png）；接着是每个镜头的完整提示词和实际运行的命令；总花费和余额变化（再运行一次 scripts/flowvideo/fv.sh credits user）；建议保留哪些、哪些重拍及原因；最后写复现方法：Workflow({ name: 'flow-video', args: { project: '${P}', approve: true } })。
   可以参照样例 assets/flow/example-coffee-desk/README.md 的写法。
返回 readme 路径、total_credits，以及建议保留（keep）和重拍（reshoot）的镜头 id。`, { label: 'record', phase: 'Record', schema: REC })

return { status: 'done', project: P, spent, results, record: rec }
