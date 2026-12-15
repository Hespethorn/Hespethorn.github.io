---
title: 无密码不等于无依赖：读 Passkey Blues
date: 2026-12-15
categories: [CS-Principles, 身份认证]
tags: [系统设计, 架构设计, 工程实践, 网络协议, 身份认证]
series: [身份认证]
abbrlink: passkey-blues-20261215
---

## 一、认证问题转移

### 原文核心观点

Sedat Kapanoğlu 在 [Passkey blues](https://ssg.dev/passkey-blues/) 中讨论了无密码认证（Passwordless Authentication）推广过程中一组容易被忽略的问题：凭据备份、账户恢复、多个认证器的管理，以及凭据提供方失效后如何继续访问账户。

我尤其认同他对同步与备份的区分。把一份凭据同步到同一平台下的手机、平板和电脑，能够降低单台设备损坏造成的损失，却不一定能够抵御平台账户失效。表面上，凭据拥有了多个副本；实际上，这些副本可能仍处于同一个信任域之内。

这篇文章不是在否定通行密钥（Passkey）的密码学基础。它提出的是一个更广泛的系统问题：当认证方式从人能够记忆和转移的秘密，变成由软件与硬件共同管理的密码学凭据时，用户是否仍然拥有足够的控制能力？

### 安全目标差异

传统密码认证与 Passkey 的差异，不仅在于用户是否需要输入字符，还在于服务端验证身份的依据发生了变化。

| 维度 | 密码认证 | Passkey 认证 |
| --- | --- | --- |
| 验证依据 | 用户掌握的共享秘密 | 对私钥的控制及符合策略的验证操作 |
| 服务端存储 | 通常为带盐的密码哈希 | 公钥及凭据相关元数据 |
| 跨站钓鱼 | 可能诱导用户提交密码 | 依靠站点绑定抵抗常规凭据钓鱼 |
| 设备更换 | 可重新输入或导入密码 | 依赖同步、迁移或重新登记 |
| 长期恢复 | 依赖秘密副本与恢复策略 | 依赖可用认证器与恢复策略 |

这并不意味着密码在整体上更可靠。人类选择的密码可能过弱、重复使用或遭受钓鱼，独立保存的密码副本也可能泄露。Passkey 改善了正常认证路径中的重要安全性质，只是账户可恢复性并不会随之自动改善。

**本质一句话：认证机制的升级改变了风险的分布，却不能替代对整个账户生命周期的设计。**

## 二、公钥认证机制

### 注册验证过程

Passkey 基于 FIDO2 体系。Web Authentication（WebAuthn）规定 Web 应用访问公钥凭据的接口，客户端到认证器协议（Client to Authenticator Protocol，CTAP）则支持客户端与外部认证器之间的交互。

网站作为依赖方（Relying Party，RP），在注册过程中提供随机挑战及注册参数；认证器创建密钥对，服务端保存公钥、凭据标识及相关元数据。私钥由认证器或凭据提供方管理，并不作为登录秘密提交给网站。

在后续登录中，网站生成新的挑战（Challenge）。客户端与认证器共同完成与站点绑定的签名操作，服务端检查挑战、来源（Origin）、RP ID、认证标志及签名等内容。指纹、人脸或 PIN 可以用于本地用户验证，但网站通常不接收生物识别原始数据。

<svg viewBox="0 0 680 338" width="100%" font-family="system-ui, sans-serif" role="img" aria-label="Passkey 注册与认证简化流程">
  <rect x="0" y="0" width="680" height="338" rx="12" fill="#f7f9fc"/>
  <rect x="20" y="18" width="300" height="49" rx="7" fill="#dbeafe" stroke="#93b4df"/>
  <rect x="360" y="18" width="300" height="49" rx="7" fill="#dcfce7" stroke="#9ac6aa"/>
  <g font-size="16" font-weight="600" text-anchor="middle" fill="#1f2933"><text x="170" y="38">客户端与认证器</text><text x="510" y="38">网站服务端</text></g>
  <g font-size="12" text-anchor="middle" fill="#475569"><text x="170" y="55">管理私钥与用户验证</text><text x="510" y="55">管理公钥与账户关联</text></g>
  <path d="M170 67 V313 M510 67 V313" fill="none" stroke="#94a3b8" stroke-dasharray="5 5"/>
  <rect x="20" y="78" width="64" height="24" rx="4" fill="#e2e8f0"/><text x="52" y="95" text-anchor="middle" font-size="12" fill="#334155">注册</text>
  <g stroke="#64748b" stroke-width="1.6" fill="none"><path d="M510 110 H170 l8 -5 m-8 5 l8 5"/><path d="M170 158 H510 l-8 -5 m8 5 l-8 5"/><path d="M510 221 H170 l8 -5 m-8 5 l8 5"/><path d="M170 272 H510 l-8 -5 m8 5 l-8 5"/></g>
  <g font-size="13" text-anchor="middle" fill="#1f2933"><text x="340" y="104">注册挑战与参数</text><text x="340" y="152">公钥及注册响应</text><text x="340" y="215">新的认证挑战</text><text x="340" y="266">签名与认证响应</text></g>
  <rect x="25" y="121" width="132" height="29" rx="5" fill="#dbeafe"/><text x="91" y="140" font-size="12" text-anchor="middle" fill="#1e3a5f">创建密钥对</text>
  <rect x="523" y="164" width="132" height="29" rx="5" fill="#dcfce7"/><text x="589" y="183" font-size="12" text-anchor="middle" fill="#28543b">登记公钥</text>
  <rect x="20" y="190" width="64" height="24" rx="4" fill="#e2e8f0"/><text x="52" y="207" text-anchor="middle" font-size="12" fill="#334155">登录</text>
  <rect x="25" y="232" width="132" height="29" rx="5" fill="#dbeafe"/><text x="91" y="251" font-size="12" text-anchor="middle" fill="#1e3a5f">用户验证与签名</text>
  <rect x="523" y="282" width="132" height="29" rx="5" fill="#dcfce7"/><text x="589" y="301" font-size="12" text-anchor="middle" fill="#28543b">校验认证响应</text>
  <text x="340" y="326" font-size="11" text-anchor="middle" fill="#475569">概念示意：省略具体 WebAuthn 字段、客户端处理及异常分支</text>
</svg>

### 信任范围边界

站点绑定是 Passkey 抵抗常规钓鱼的重要原因。即使用户打开外观相似的伪造网站，该网站通常也无法请求对真实目标站点有效的认证响应。服务端泄露的公钥也不能直接用于伪造签名。

不过，认证成功不等于用户的全部操作都是可信的。会话令牌被窃取、终端受控、账户恢复流程被滥用等情况，仍可能造成账户失陷。Passkey 本身并不解决所有这些问题。

原文担心网站继续保留密码会削弱 Passkey 的安全收益。我认为这一判断有必要区分两种情形：若密码能够单独取得相同权限，攻击者确实可以绕开 Passkey；若密码登录受到额外验证与权限约束，Passkey 在日常登录中的抗钓鱼收益仍然存在。认证系统的整体保证取决于所有能够取得账户控制权的路径，而不只是其中最强的一条。

**本质一句话：公钥认证提高了特定验证路径的安全性，账户整体安全仍由全部有效访问路径共同决定。**

## 三、凭据控制边界

### 同步备份差异

FIDO Alliance 将 Passkey 区分为同步型（Synced Passkey）和设备绑定型（Device-bound Passkey）。前者可以通过凭据提供方在受支持的设备间同步；后者的私钥不能离开其所属认证器，例如某些硬件安全密钥。

同步、独立备份、跨平台迁移与账户恢复是四个不同的能力。

| 能力 | 所解决的问题 | 不一定解决的问题 |
| --- | --- | --- |
| 凭据同步 | 单台终端损坏或更换 | 提供方账户不可访问 |
| 独立备份 | 在原保存环境失效后恢复凭据 | 备份自身的泄露与失效 |
| 跨平台迁移 | 更换凭据提供方 | 原提供方已不可访问时的恢复 |
| 多凭据登记 | 某个认证器不可用时继续登录 | 网站拒绝其他认证路径 |
| 账户恢复 | 所有原有凭据不可用时重新获得控制 | 恢复身份核验不足造成的接管 |

原文对备份的定义实际上更接近独立恢复能力。这种定义有价值，但不宜据此断言所有 Passkey 都无法备份或迁移。不同认证器与提供方有不同的导出约束，FIDO 的凭据交换格式（Credential Exchange Format，CXF）和凭据交换协议（Credential Exchange Protocol，CXP）也在针对提供方之间的安全转移建立规范。CXF 已有 Proposed Standard 版本，CXP 则可查阅其工作草案。规范的存在并不意味着任意产品、任意凭据都已具备互操作能力。

### 共同失效风险

假设一个网站允许用户登记多个 Passkey。用户将其中一份同步到三台设备，另行登记一个物理安全密钥。以下是抽象的故障域示意，不对应特定产品的实测结果。

<svg viewBox="0 0 680 290" width="100%" font-family="system-ui, sans-serif" role="img" aria-label="同步副本与独立认证器的故障域">
  <rect x="0" y="0" width="680" height="290" rx="12" fill="#f7f9fc"/>
  <rect x="20" y="16" width="640" height="43" rx="7" fill="#e2e8f0" stroke="#b8c2cf"/>
  <text x="340" y="43" font-size="15" font-weight="600" text-anchor="middle" fill="#1f2933">同一网站账户：登记两份独立凭据</text>
  <path d="M340 59 V77 H217 V94 M340 77 H544 V94" fill="none" stroke="#64748b" stroke-width="1.6"/>
  <rect x="20" y="94" width="400" height="149" rx="9" fill="#eff6ff" stroke="#93b4df" stroke-dasharray="5 4"/>
  <rect x="440" y="94" width="220" height="149" rx="9" fill="#f0fdf4" stroke="#9ac6aa" stroke-dasharray="5 4"/>
  <text x="220" y="116" font-size="14" font-weight="600" text-anchor="middle" fill="#1e3a5f">故障域 A：同一凭据提供方</text>
  <text x="550" y="116" font-size="14" font-weight="600" text-anchor="middle" fill="#28543b">故障域 B：独立认证器</text>
  <rect x="101" y="129" width="238" height="35" rx="6" fill="#dbeafe"/><text x="220" y="151" font-size="13" text-anchor="middle" fill="#1e3a5f">凭据 A · 同步管理</text>
  <path d="M220 164 V177 H88 V186 M220 177 V186 M220 177 H352 V186" fill="none" stroke="#64748b" stroke-width="1.5"/>
  <g fill="#ffffff" stroke="#b8cce8"><rect x="35" y="186" width="106" height="35" rx="5"/><rect x="167" y="186" width="106" height="35" rx="5"/><rect x="299" y="186" width="106" height="35" rx="5"/></g>
  <g font-size="12" text-anchor="middle" fill="#334155"><text x="88" y="208">手机</text><text x="220" y="208">平板</text><text x="352" y="208">电脑</text></g>
  <rect x="458" y="145" width="184" height="58" rx="6" fill="#dcfce7"/><g font-size="13" text-anchor="middle" fill="#28543b"><text x="550" y="168">凭据 B</text><text x="550" y="187">物理安全密钥</text></g>
  <text x="340" y="271" font-size="12" text-anchor="middle" fill="#475569">设备副本数量不等于独立恢复路径数量</text>
</svg>

如果手机损坏，其他同步设备可能仍然可以登录；如果提供方账户无法恢复，所有同步设备的可用性则取决于其本地状态与提供方实现。不能假定平台账户失效会立即删除全部本地凭据，也不能假定本地凭据永远可用。

独立登记的硬件安全密钥能够降低对该提供方的依赖，前提是安全密钥仍可用、网站仍认可该凭据，并且用户能够完成所需的验证。它与同步型凭据也仍共享网站账户这一上游依赖。

因此，我更关心的是故障相关性，而不是单纯计算凭据副本的数量。多个副本可能只增加了设备层面的冗余，并没有增加平台层面的独立性。

**本质一句话：凭据冗余的价值取决于它们能否跨越需要防范的共同故障域。**

## 四、恢复路径设计

### 恢复安全取舍

认证系统既要拒绝非法访问，也要允许合法用户在设备丢失、凭据损坏等情况下重新获得访问权。这两类目标并不总是同时改善。

若账户恢复只依赖电子邮件，那么邮件账户被接管就可能转化为目标账户的接管风险；若网站完全禁止恢复，而用户又没有其他可用凭据，合法用户也可能永久丧失访问能力。

原文还讨论了凭据管理器将密码、一次性验证码与 Passkey 集中保存的问题。集中管理能够改善使用体验，但可能造成多个认证要素共享同一保护边界。需要注意的是，登录时未再次弹出生物识别窗口，并不足以证明协议没有完成用户验证，也不足以断言所有管理器都只提供单因素认证。具体保证取决于认证器的用户验证策略、凭据提供方的解锁与恢复机制，以及依赖方对认证结果的校验要求。

我更倾向于按照账户的重要程度设计恢复策略，而不是要求所有账户统一采用某一种凭据。普通消费账户与企业高权限账户的风险、恢复成本及管理能力并不相同。

### 凭据生命周期

从系统设计角度，Passkey 的登记只是凭据生命周期的起点。网站还需要处理凭据命名、查询、追加、替换、撤销以及恢复后的会话处置。

原文提到某些网站不能合理支持多个 Passkey，或者无法为安全密钥设置清晰名称。这些看似细小的交互问题，会直接影响用户能否识别丢失的认证器并准确撤销其权限。网站显示的凭据名称应当服务于管理，但不能把用户填写的名称误当成经过验证的硬件身份。

一套较完整的凭据管理界面，应当允许用户区分不同登记项，了解可获得的创建时间、最近使用时间及相关状态，并能够在经过适当身份验证后撤销指定凭据。同步型凭据的多个设备副本可能对应同一个服务端登记项，因此也不能承诺总是能够通过网站单独撤销其中一台设备。

长期使用还要求用户能够在旧认证器仍然可用时登记新认证器、验证新路径并撤销旧凭据。硬件的物理寿命、接口变化、软件兼容性和提供方业务延续都存在不确定性，不能把购买一个安全密钥等同于获得永久可用的恢复方式。

**本质一句话：可靠的身份系统必须把凭据失效、替换和恢复作为正常生命周期的一部分。**

## 五、工程验收判据

### 异常场景验证

如果我负责验收一个支持 Passkey 的网站，我不会只检查正常的注册与登录是否成功。更重要的是验证凭据发生变化时，系统能否维持预先定义的安全和可用性保证。

下表是设计层面的测试建议，并非对具体网站的测试报告。

| 测试场景 | 预期判据 |
| --- | --- |
| 登记第二份独立凭据 | 按账户策略追加，不意外覆盖原凭据 |
| 更换同步设备 | 在受支持的条件下验证同步或迁移路径 |
| 原提供方不可访问 | 预先登记的独立凭据仍可按策略使用 |
| 丢失单个认证器 | 能识别并撤销对应登记项 |
| 重放旧认证响应 | 拒绝已失效或已使用的挑战 |
| 来源或 RP ID 不匹配 | 拒绝不符合预期站点约束的认证响应 |
| 账户恢复申请 | 根据风险执行身份核验并限制未授权恢复 |
| 恢复后的凭据变更 | 按策略撤销失陷凭据、处理旧会话并通知用户 |

### 用户控制能力

我读完这篇文章后，更关注的不是 Passkey 与密码谁将最终取代谁，而是认证系统能否把安全收益与用户的长期控制能力同时交付。

密码可以被用户独立记录，这是可携带性的优势，也是共享秘密容易被复制和窃取的原因。Passkey 将日常认证从共享秘密转向公钥凭据，减少了一类重要风险，同时使凭据管理软件、硬件认证器及其恢复机制承担更多责任。

这种变化并非必然导致平台锁定。开放协议、独立认证器和安全的凭据交换都可以降低依赖，但它们需要网站和提供方真正支持，并以可理解的方式呈现给用户。

评价一种认证方案时，我会同时检查三个条件：攻击者能否绕过正常认证，合法用户能否在预期故障下恢复访问，以及用户能否在不失去账户的情况下更换凭据管理环境。这三个条件分别对应安全性、可恢复性和可迁移性，不能只用登录步骤的数量衡量。

**本质一句话：无密码认证的最终价值不只是减少输入密码的次数，而是在抵抗非法访问的同时维持合法用户对账户的长期控制。**

---

**参考资料**：

- Sedat Kapanoğlu, [Passkey blues](https://ssg.dev/passkey-blues/)。
- W3C, [Web Authentication: An API for accessing Public Key Credentials — Level 3](https://www.w3.org/TR/webauthn-3/)。
- FIDO Alliance, [Passkeys](https://fidoalliance.org/passkeys/)。
- FIDO Alliance, [Credential Exchange Format](https://fidoalliance.org/specs/cx/cxf-v1.0-ps-20250814.html)。
- FIDO Alliance, [Credential Exchange Protocol](https://fidoalliance.org/specs/cx/cxp-v1.0-wd-20241003.html)。
- OWASP, [Passkey Security Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Passkey_Security_Cheat_Sheet.html)。
