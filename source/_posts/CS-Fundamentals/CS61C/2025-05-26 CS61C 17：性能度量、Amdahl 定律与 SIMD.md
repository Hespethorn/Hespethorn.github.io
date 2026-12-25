---
title: CS61C 17：性能度量、Amdahl 定律与 SIMD
date: 2025-05-26
categories: [CS-Fundamentals, CS61C]
tags:
  - 性能优化
  - 系统设计
  - 工程实践
  - Linux
series: [CS61C]
katex: true
abbrlink: c61c0117
---

## 一、延迟与吞吐

谈性能先要分清两个量。延迟描述单个任务从开始到结束需要多久，吞吐描述单位时间内完成多少任务。对交互式服务，延迟往往直接影响体验；对批处理与数据中心，吞吐更接近成本指标。两者并不总是同向改善：并行化可能提高吞吐，却因调度与同步让单个任务的延迟变大。

比较优化前后，必须固定输入与输出语义、测量范围、编译参数和运行环境。只报一次峰值耗时，无法区分真实改进与噪声、缓存预热或频率波动。可复现的性能结论需要多次样本、明确的统计口径与适用边界。

| 指标 | 含义 | 何时更适合 |
| --- | --- | --- |
| 平均延迟 | 多次请求耗时的算术平均 | 请求耗时分布较集中 |
| 尾延迟（P99） | 99% 请求不超过的耗时 | 在线服务对慢请求敏感 |
| 吞吐 | 单位时间完成的任务数 | 批处理与资源利用率评估 |
| 加速比 | 基线耗时除以优化后耗时 | 同一任务同一输入的前后对比 |

其中尾延迟常被平均值掩盖：少量极慢请求会显著影响用户体验，却几乎不改变算术平均。报告性能时同时给出中位数与高分位，比只给一个均值更能反映真实分布。

## 二、CPU 时间分解

处理器执行时间可以分解为三个可乘的因子：

$$
T_{\text{CPU}}=N_{\text{inst}}\times \text{CPI}\times T_{\text{clk}}
$$

其中 $N_{\text{inst}}$ 是执行的指令数，$\text{CPI}$ 是每条指令的平均时钟周期数，$T_{\text{clk}}$ 是时钟周期长度。编译器与 ISA 主要影响指令数与 CPI，微架构与工艺影响 CPI 与时钟频率。三个因子相互牵制：为缩短指令数而引入复杂指令，可能抬高 CPI 或拉长时钟周期。

程序实际经历的 wall time 还包含等待调度、锁竞争、缓存缺失与 I/O 时间，因此 $T_{\text{wall}}\ge T_{\text{CPU}}$。用 CPU 时间推断端到端耗时，前提是这个程序主要受计算约束而非访存或 I/O 约束。

<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 680 220" width="100%" font-family="system-ui, sans-serif">
  <rect width="680" height="220" rx="12" fill="#f7f9fc"/>
  <text x="340" y="27" text-anchor="middle" font-size="17" font-weight="bold" fill="#1f2933">CPU 时间的三个乘数因子</text>
  <rect x="25" y="56" width="185" height="62" rx="7" fill="#dbeafe"/>
  <text x="117" y="81" text-anchor="middle" font-size="14" fill="#1f2933">指令数 N</text>
  <text x="117" y="102" text-anchor="middle" font-size="12" fill="#475569">程序、编译器、ISA</text>
  <text x="226" y="95" text-anchor="middle" font-size="20" fill="#64748b">×</text>
  <rect x="248" y="56" width="185" height="62" rx="7" fill="#fef3c7"/>
  <text x="340" y="81" text-anchor="middle" font-size="14" fill="#1f2933">CPI</text>
  <text x="340" y="102" text-anchor="middle" font-size="12" fill="#475569">流水线、冒险、命中率</text>
  <text x="449" y="95" text-anchor="middle" font-size="20" fill="#64748b">×</text>
  <rect x="471" y="56" width="185" height="62" rx="7" fill="#d1fae5"/>
  <text x="563" y="81" text-anchor="middle" font-size="14" fill="#1f2933">时钟周期 T</text>
  <text x="563" y="102" text-anchor="middle" font-size="12" fill="#475569">微架构、工艺、频率</text>
  <path d="M117 118 L117 150 L563 150 L563 118" stroke="#64748b" stroke-width="2" fill="none"/>
  <rect x="215" y="150" width="250" height="42" rx="7" fill="#bfdbfe"/>
  <text x="340" y="176" text-anchor="middle" font-size="14" fill="#1f2933">T_CPU</text>
  <text x="340" y="209" text-anchor="middle" font-size="13" fill="#64748b">wall time 还需加上等待、调度与 I/O</text>
</svg>

## 三、Amdahl 定律

设原执行时间中可加速部分占比为 $p$，该部分加速 $s$ 倍，其余 $1-p$ 不变且不计额外开销，则整体加速比为：

$$
S(p,s)=\frac{1}{(1-p)+\dfrac{p}{s}},\qquad \lim_{s\to\infty}S=\frac{1}{1-p}
$$

第二个式子给出了最关键的边界：无论把可加速部分优化到多快，整体收益都被不可加速的 $1-p$ 卡住。取 $p=0.9$、$s=8$，得到 $S=1/(0.1+0.9/8)\approx 4.706$，而不是局部的 8 倍；即便 $s\to\infty$，上限也只有 10 倍。

| 可加速占比 $p$ | 局部加速 $s=2$ | 局部加速 $s=4$ | 局部加速 $s=8$ | 理论上限 $s\to\infty$ |
| --- | ---: | ---: | ---: | ---: |
| 0.5 | 1.333 | 1.600 | 1.778 | 2.000 |
| 0.8 | 1.538 | 2.500 | 3.478 | 5.000 |
| 0.9 | 1.818 | 3.077 | 4.706 | 10.000 |
| 0.95 | 1.905 | 3.478 | 5.926 | 20.000 |

**Amdahl 定律的本质是固定工作量下，整体收益受不可加速串行份额的绝对约束。**

模型还有两个工程前提。其一，工作量固定；若加速后用户扩大问题规模，应改用 Gustafson 类模型衡量吞吐扩张。其二，不含新增开销；实际并行化引入的同步、通信与线程启动成本，会让实测加速低于上表预测。

这两个前提对应两种不同的优化目标：固定问题规模时追求缩短单次运行时间，受 Amdahl 上界约束；固定时间预算时扩大可处理的问题规模，则可借助更多计算资源处理更大的数据。把两种目标混在同一张表里比较，容易得出互相矛盾的结论。

### 收益的边际递减

对 $S(p,s)$ 关于局部加速 $s$ 求导，得 $\frac{\mathrm{d}S}{\mathrm{d}s}=\frac{p}{\bigl((1-p)+p/s\bigr)^2\,s^2}>0$，可以看到边际收益随 $s$ 增大迅速衰减。导数为正说明加速永远带来收益，但它随 $s$ 增大而减小。取 $p=0.9$，整体加速从 $s=2$ 的 1.818 提到 $s=4$ 的 3.077，增幅约 1.69 倍；再从 $s=4$ 提到 $s=8$ 的 4.706，增幅约 1.53 倍，继续投入局部加速的边际价值逐步下降。这也是为什么在优化前先测量各阶段时间占比，比盲目追求某个热点函数的极限加速更有价值。

## 四、SIMD 车道模型

SIMD 指单指令多数据：一条向量指令同时对多个独立 lane 施加相同运算。与多线程不同，向量执行仍由单一指令流驱动，各 lane 在数据上并行。以四个 lane 的逐元素加法为例，`C[i] = A[i] + B[i]` 在一条指令内完成四组加法。

<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 680 240" width="100%" font-family="system-ui, sans-serif">
  <rect width="680" height="240" rx="12" fill="#f7f9fc"/>
  <text x="340" y="27" text-anchor="middle" font-size="17" font-weight="bold" fill="#1f2933">四 lane 的 SIMD 逐元素加法</text>
  <text x="28" y="68" font-size="13" fill="#475569">lane</text>
  <text x="28" y="106" font-size="13" fill="#1f2933">A</text>
  <text x="28" y="144" font-size="13" fill="#1f2933">B</text>
  <text x="28" y="184" font-size="13" fill="#475569">SIMD ADD</text>
  <text x="28" y="220" font-size="13" fill="#1f2933">C</text>
  <rect x="120" y="44" width="128" height="36" rx="5" fill="#f1f5f9"/>
  <rect x="256" y="44" width="128" height="36" rx="5" fill="#f1f5f9"/>
  <rect x="392" y="44" width="128" height="36" rx="5" fill="#f1f5f9"/>
  <rect x="528" y="44" width="128" height="36" rx="5" fill="#f1f5f9"/>
  <text x="184" y="67" text-anchor="middle" font-size="13" fill="#64748b">0</text>
  <text x="320" y="67" text-anchor="middle" font-size="13" fill="#64748b">1</text>
  <text x="456" y="67" text-anchor="middle" font-size="13" fill="#64748b">2</text>
  <text x="592" y="67" text-anchor="middle" font-size="13" fill="#64748b">3</text>
  <rect x="120" y="84" width="128" height="36" rx="5" fill="#dbeafe"/>
  <rect x="256" y="84" width="128" height="36" rx="5" fill="#dbeafe"/>
  <rect x="392" y="84" width="128" height="36" rx="5" fill="#dbeafe"/>
  <rect x="528" y="84" width="128" height="36" rx="5" fill="#dbeafe"/>
  <text x="184" y="107" text-anchor="middle" font-size="14" fill="#1f2933">a0</text>
  <text x="320" y="107" text-anchor="middle" font-size="14" fill="#1f2933">a1</text>
  <text x="456" y="107" text-anchor="middle" font-size="14" fill="#1f2933">a2</text>
  <text x="592" y="107" text-anchor="middle" font-size="14" fill="#1f2933">a3</text>
  <rect x="120" y="122" width="128" height="36" rx="5" fill="#bfdbfe"/>
  <rect x="256" y="122" width="128" height="36" rx="5" fill="#bfdbfe"/>
  <rect x="392" y="122" width="128" height="36" rx="5" fill="#bfdbfe"/>
  <rect x="528" y="122" width="128" height="36" rx="5" fill="#bfdbfe"/>
  <text x="184" y="145" text-anchor="middle" font-size="14" fill="#1f2933">b0</text>
  <text x="320" y="145" text-anchor="middle" font-size="14" fill="#1f2933">b1</text>
  <text x="456" y="145" text-anchor="middle" font-size="14" fill="#1f2933">b2</text>
  <text x="592" y="145" text-anchor="middle" font-size="14" fill="#1f2933">b3</text>
  <text x="184" y="185" text-anchor="middle" font-size="18" fill="#dc2626">+</text>
  <text x="320" y="185" text-anchor="middle" font-size="18" fill="#dc2626">+</text>
  <text x="456" y="185" text-anchor="middle" font-size="18" fill="#dc2626">+</text>
  <text x="592" y="185" text-anchor="middle" font-size="18" fill="#dc2626">+</text>
  <rect x="120" y="200" width="128" height="32" rx="5" fill="#d1fae5"/>
  <rect x="256" y="200" width="128" height="32" rx="5" fill="#d1fae5"/>
  <rect x="392" y="200" width="128" height="32" rx="5" fill="#d1fae5"/>
  <rect x="528" y="200" width="128" height="32" rx="5" fill="#d1fae5"/>
  <text x="184" y="221" text-anchor="middle" font-size="14" fill="#1f2933">c0</text>
  <text x="320" y="221" text-anchor="middle" font-size="14" fill="#1f2933">c1</text>
  <text x="456" y="221" text-anchor="middle" font-size="14" fill="#1f2933">c2</text>
  <text x="592" y="221" text-anchor="middle" font-size="14" fill="#1f2933">c3</text>
</svg>

向量宽度依 ISA 与实现而定，并非所有平台都是固定四 lane。RISC-V V 扩展甚至允许在运行时配置向量长度，编译器必须查询实际可用宽度并生成相应的尾部处理代码。把向量宽度写成常量，会牺牲可移植性。

**SIMD 的本质是一条指令流对多个独立数据施加同一操作，因此只适用于 lane 之间没有跨元素依赖的计算。**

## 五、向量化的前提

自动向量化是否生效，取决于循环能否被证明无别名、无跨迭代依赖且尾部可安全处理。常见障碍包括：

| 障碍 | 表现 | 应对方式 |
| --- | --- | --- |
| 内存别名 | `in` 与 `out` 可能重叠 | 使用 `restrict` 或证明区间不相交 |
| 循环携带依赖 | `a[i]` 依赖 `a[i-1]` | 改写算法或换用扫描原语 |
| 非整倍数尾部 | 长度不是 lane 宽度整数倍 | 掩码 lane 或保留标量尾部循环 |
| 条件执行 | 循环内含分支 | 向量掩码（predication） |
| 归约 | 多 lane 合并为一个结果 | 归约指令；浮点需关注顺序差异 |

除了指令侧，数据供给也会成为瓶颈。若读取 $D$ 字节所需时间为 $T_{\text{mem}}=D/B_{\text{mem}}$，而计算侧吞吐已超过内存带宽 $B_{\text{mem}}$，再增加向量宽度也无法提高端到端速度。判断是否值得向量化，我习惯先看算术强度（每字节的运算量），再核对编译器报告或实际反汇编，而不是看到 `-O3` 就假定一定生成向量指令。

用 $I_{\text{arith}}$ 表示每字节访存对应的浮点运算次数，可以粗略区分程序落在计算受限还是访存受限一侧：

$$
I_{\text{arith}}=\frac{N_{\text{flops}}}{D_{\text{bytes}}},\qquad
T\ge\max\left(\frac{N_{\text{flops}}}{P_{\text{peak}}},\ \frac{D_{\text{bytes}}}{B_{\text{mem}}}\right)
$$

前一项是峰值算力决定的计算下界，后一项是内存带宽决定的访存下界，两者较大者主导执行时间。逐元素平方这类运算的算术强度偏低，通常在访存受限区；矩阵乘这类复用充分的计算算术强度高，更容易从向量化与分块中获益。

<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 680 230" width="100%" font-family="system-ui, sans-serif">
  <rect width="680" height="230" rx="12" fill="#f7f9fc"/>
  <text x="340" y="27" text-anchor="middle" font-size="17" font-weight="bold" fill="#1f2933">向量化的逐层检查</text>
  <rect x="30" y="48" width="160" height="44" rx="6" fill="#dbeafe"/>
  <text x="110" y="75" text-anchor="middle" font-size="13" fill="#1f2933">无跨迭代依赖</text>
  <line x1="190" y1="70" x2="225" y2="70" stroke="#64748b" stroke-width="2"/>
  <polygon points="232,70 222,65 222,75" fill="#64748b"/>
  <rect x="232" y="48" width="160" height="44" rx="6" fill="#dbeafe"/>
  <text x="312" y="75" text-anchor="middle" font-size="13" fill="#1f2933">别名可证明不重叠</text>
  <line x1="392" y1="70" x2="427" y2="70" stroke="#64748b" stroke-width="2"/>
  <polygon points="434,70 424,65 424,75" fill="#64748b"/>
  <rect x="434" y="48" width="216" height="44" rx="6" fill="#fef3c7"/>
  <text x="542" y="75" text-anchor="middle" font-size="13" fill="#1f2933">尾部与对齐有处理</text>
  <path d="M542 92 L542 122" stroke="#64748b" stroke-width="2" fill="none"/>
  <polygon points="542,129 536,119 548,119" fill="#64748b"/>
  <rect x="380" y="129" width="270" height="46" rx="6" fill="#d1fae5"/>
  <text x="515" y="157" text-anchor="middle" font-size="13" fill="#1f2933">核对编译器报告或反汇编</text>
  <path d="M380 152 L120 152 L120 122" stroke="#dc2626" stroke-width="2" fill="none"/>
  <polygon points="120,115 114,125 126,125" fill="#dc2626"/>
  <rect x="30" y="70" width="160" height="44" rx="6" fill="#fecaca" opacity="0.9"/>
  <text x="110" y="97" text-anchor="middle" font-size="13" fill="#1f2933">任一不成立则回退标量</text>
  <text x="340" y="208" text-anchor="middle" font-size="13" fill="#64748b">向量化不是编译开关，而是需要语义与数据流双重满足的变换</text>
</svg>

## 六、模型推演

验证程序对长度 11 的数组求平方，用普通循环与四元素展开加尾部处理对照。先独立手算两个关键数值：

$$
\sum_{i=0}^{10} i^2 = 0+1+4+9+16+25+36+49+64+81+100 = 385
$$

长度 11 按每组 4 个元素可分出 2 个完整组（覆盖下标 0–7），剩余下标 8、9、10 共 3 个元素进入尾部循环，因此末元素为 $10^2=100$。Amdahl 表按 $S=1/(0.1+0.9/s)$ 对 $s=1,2,4,8$ 逐项代入，可预测 1.000、1.818、3.077、4.706。

需要说明：四元素展开演示的是 lane 分组思维，编译命令使用 `-O0`，并不生成真实 SIMD 指令，也不做性能计时。

## 七、实测核验

下面的 C 程序实现标量版与四元素展开版，用 `assert` 固化逐元素相等，并打印 Amdahl 预测值。

```c
#include <stdio.h>
#include <assert.h>
#include <stddef.h>
static void scalar(const int *a,int *b,size_t n){
    for(size_t i=0;i<n;++i)b[i]=a[i]*a[i];
}
static void groups4(const int *a,int *b,size_t n){
    size_t i=0;
    while(n-i>=4){
        b[i]=a[i]*a[i]; b[i+1]=a[i+1]*a[i+1];
        b[i+2]=a[i+2]*a[i+2]; b[i+3]=a[i+3]*a[i+3]; i+=4;
    }
    for(;i<n;++i)b[i]=a[i]*a[i];
}
int main(void){
    int a[11],x[11],y[11],sum=0;
    for(int i=0;i<11;++i)a[i]=i;
    scalar(a,x,11);groups4(a,y,11);
    for(int i=0;i<11;++i){assert(x[i]==y[i]);sum+=y[i];}
    printf("equal 11 values, sum=%d, tail=%d\n",sum,y[10]);
    for(int s=1;s<=8;s*=2)printf("local speed %d, overall %.3f\n",s,1/(0.1+0.9/s));
    assert(sum==385);
}
```

```bash
gcc -std=c11 -O0 -Wall -Wextra -pedantic example.c -o example
./example
```

本次 Linux x86-64 环境实际输出如下：

```text
equal 11 values, sum=385, tail=100
local speed 1, overall 1.000
local speed 2, overall 1.818
local speed 4, overall 3.077
local speed 8, overall 4.706
```

逐项对照推演核验：

| 验证项目 | 实际结果 | 依据 |
| --- | --- | --- |
| 11 个输出逐元素相等 | 相等 | 两版实现同一平方映射 |
| 平方和 `sum` | 385 | $\sum_{i=0}^{10}i^2=385$ |
| 尾部元素 `tail` | 100 | 长度 11 余 3 个元素，`10^2=100` |
| $s=8$ 的整体加速 | 4.706 | $1/(0.1+0.9/8)$ |

输入范围 0–10 保证平方不发生 `int` 溢出。Amdahl 数值是计算模型而非实测加速；若要检验平台 SIMD，应固定工具链、查看真实汇编，并记录运行平台的指令支持与多次性能样本分布。

## 八、工程边界

| 易错判断 | 更准确的说法 |
| --- | --- |
| 局部加速 8 倍则整体接近 8 倍 | 必须按原时间占比套用 Amdahl，并计入新增开销 |
| 循环展开等于 SIMD | 展开可能只是多条标量指令，需检查代码生成 |
| 向量循环自动覆盖任意长度 | 需要显式处理非整倍数尾部与对齐约束 |
| `-O3` 一定生成向量指令 | 别名、依赖或库调用都可能阻止向量化 |
| 向量宽度固定为四 lane | 依 ISA 与实现，RISC-V V 扩展可运行时配置 |

性能工作里最容易失真的环节，是把模型数值当成端到端承诺。我更倾向先确认加速预算里不可优化的部分有多大，再决定优化目标是否值得投入，并用固定环境下的重复测量验证结论。

**性能优化的本质是在固定语义与固定工作量前提下，识别真正的瓶颈份额，并用可复现测量替代局部直觉。**

---

**相关阅读**：
- [CS61C 15：缓存局部性、平均访问时间与地址拆分](/posts/c61c0115/)
- [CS61C 16：组相联、替换策略、写策略与程序局部性](/posts/c61c0116/)
- [CS61C 18：线程级并行、共享状态与 MIMD](/posts/c61c0118/)
