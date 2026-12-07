---
title: "快速排序（QuickSort）原理解析与 C++ 模板总结"
date: 2025-04-12
category: "算法"
description: "从分治思想、Hoare 双指针划分到随机化基准与三路快排，整理刷题中最稳妥的 C++ 快速排序模板与常见边界坑点。"
readTime: "约 5 分钟"
views: 0
---

## 前言
刷 LeetCode 时，**快速排序（QuickSort）**几乎是绕不开的经典算法。它不仅本身常考（如手写快排、第 K 大元素 `QuickSelect`），背后的**分治思想**与**双指针划分**更是很多高频题的基石。

---

## 一、核心思想：分治三步走

快速排序采用经典的**分治（Divide and Conquer）** 策略：

1. **选基准（Pivot）**：在当前区间 `[l, r]` 中挑选一个基准值 `pivot`（推荐随机选取或取中点，避免有序数组退化）。
2. **做划分（Partition）**：把小于等于 `pivot` 的元素挪到左边，大于等于 `pivot` 的元素挪到右边。
3. **递归排序**：分别对左右两个子区间递归执行同样的操作，直到区间长度 ≤ 1。

---

## 二、最稳妥的 C++ 双指针模板（Hoare 划分）

相比容易在大量重复元素上退化的单边 Lomuto 划分，**Hoare 双向扫描 + 中点/随机基准**在 LeetCode 912（排序数组）等卡常题上更稳：

```cpp
#include <vector>
#include <utility>
using namespace std;

void quickSort(vector<int>& nums, int l, int r) {
    //退出递归的条件
    if (l >= r) return;

    // 选区间中点作为基准，避免已排序数组退化为 O(n^2)
    int pivot = nums[l + ((r - l) >> 1)];
    int i = l - 1, j = r + 1;

    while (i < j) {
        while (nums[i] < pivot) i++; 
        while (nums[j] > pivot) j--;
        if (i < j) swap(nums[i], nums[j]);
    }

    quickSort(nums, l, j);
    quickSort(nums, j + 1, r);
}
```

### 为什么边界是 `(l, j)` 和 `(j + 1, r)`？

这是写快排最容易死循环的坑点，记住一条黄金法则即可：

- 使用 `(l, j)` 和 `(j + 1, r)` 递归时，`pivot` **绝对不能取 `nums[r]`**（否则当 `pivot` 是最大值时 `j == r`，左半边仍是 `(l, r)` 会无限递归）。
- 反之，如果使用 `(l, i - 1)` 和 `(i, r)`，则 `pivot` 不能取 `nums[l]`。
- 取中点 `l + ((r - l) >> 1)` 时向下取整，永远不会等于 `r`（因为 `l < r`），所以搭配 `(l, j)` 和 `(j + 1, r)` 绝对安全。

---

## 三、进阶优化：三路快排（应对大量重复元素）

如果数组中存在极多重复元素（例如 `[2, 2, 2, ..., 2]`），可以把区间划成三段：

- `[l, lt - 1]`：严格小于 `pivot`
- `[lt, gt]`：等于 `pivot`（本轮直接归位，无需再递归）
- `[gt + 1, r]`：严格大于 `pivot`

```cpp
#include <vector>
#include <cstdlib>
#include <utility>
using namespace std;

void quickSort3Way(vector<int>& nums, int l, int r) {
    //退出递归的条件
    if (l >= r) return;

    //随机挑选基准
    int randIdx = l + rand() % (r - l + 1);
    int pivot = nums[randIdx];

    int lt = l, i = l, gt = r;
    while (i <= gt) {
        if (nums[i] < pivot) {
            swap(nums[lt++], nums[i++]);
        } else if (nums[i] > pivot) {
            swap(nums[i], nums[gt--]);
        } else {
            i++;
        }
    }

    quickSort3Way(nums, l, lt - 1);
    quickSort3Way(nums, gt + 1, r);
}
```

---

## 四、复杂度与特性速查

| 指标 | 结论 | 说明 |
| --- | --- | --- |
| **平均时间复杂度** | `O(n log n)` | 常数极小，实战中通常快于归并和堆排 |
| **最坏时间复杂度** | `O(n²)` | 每次基准都选到极值时触发（随机基准可规避） |
| **空间复杂度** | `O(log n)` | 原地交换，仅消耗递归调用栈空间 |
| **稳定性** | 不稳定 | 跨位置 `swap` 可能改变相等元素的相对顺序 |

---

## 五、刷题小贴士

- 遇到 **「第 K 大 / 前 K 小」** 问题时，只需要递归包含目标下标的那一侧，平均时间复杂度就能降到 `O(n)`（即快速选择 `QuickSelect`）。
- C++ 标准库里的 `std::sort` 底层使用的是 **Introsort（内省排序）**：以快排为主，递归过深时切换堆排保底 `O(n log n)`，小区间用插入排序收尾，堪称工程界最佳实践。
