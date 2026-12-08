---
title: "并查集（Union-Find）原理解析与 C++ 模板总结"
date: 2025-06-05
category: "算法"
description: "梳理并查集路径压缩、按大小合并、Kruskal 与带权并查集 C++ 模板"
readTime: "约 6 分钟"
views: 0
---

## 前言

刷图论和连通性题目时，**并查集（Disjoint Set Union，简称 DSU / Union-Find）** 是出场率极高、代码却非常短小精悍的数据结构。它专门用来高效处理两件事：

1. **查询（Find）**：判断两个元素是否属于同一个集合（是否连通）；
2. **合并（Union）**：把两个元素所在的集合合并成一个集合。

在同时加上**路径压缩**与**按大小（或按秩）合并**后，单次操作的均摊时间复杂度接近 `O(α(n))`（反阿克曼函数，实际工程中可视为常数 `O(1)`）。

---

## 一、核心思想：用树表示集合

并查集用一维数组 `parent[]` 来维护一片森林：

- 初始时，每个节点各自是一棵树，父节点指向自己：`parent[i] = i`；
- 每个集合以这棵树的**根节点**作为代表元（满足 `parent[root] == root`）；
- 查询两个节点 `x`、`y` 是否连通，只需判断 `find(x) == find(y)`；
- 合并两个集合时，把其中一棵树的根节点挂到另一棵树的根节点下即可。

---

## 二、最稳妥的 C++ 封装模板（路径压缩 + 按大小合并）

刷 LeetCode 或算法题时，直接封装成一个 `DSU` 结构体最不容易写错，还能顺手维护**连通分量个数 `components`** 和**每个集合的大小 `sz[]`**：

```cpp
#include <vector>
#include <numeric>
#include <utility>
using namespace std;

struct DSU {
    vector<int> parent;
    vector<int> sz;
    int components;

    explicit DSU(int n) : parent(n), sz(n, 1), components(n) {
        iota(parent.begin(), parent.end(), 0);
    }

    // 路径压缩：查找根节点的同时，把沿途节点直接挂到根下
    int find(int x) {
        return parent[x] == x ? x : (parent[x] = find(parent[x]));
    }

    // 按大小合并（小树挂到大树下），返回本次是否真正发生了合并
    bool unite(int x, int y) {
        int rx = find(x), ry = find(y);
        if (rx == ry) return false;
        if (sz[rx] < sz[ry]) swap(rx, ry);
        parent[ry] = rx;
        sz[rx] += sz[ry];
        components--;
        return true;
    }

    bool connected(int x, int y) {
        return find(x) == find(y);
    }

    int size(int x) {
        return sz[find(x)];
    }
};
```

### 为什么推荐「按大小合并」而不是只写路径压缩？

- 只写路径压缩在随机数据下已经很快，但某些刻意构造的数据可能退化到 `O(log n)`；
- 加上 `sz[]`（按大小合并）既能严格保证 `O(α(n))` 的复杂度，又能 **直接回答「某个连通块有多少个点」** 这类高频附加问法，一举两得。

---

## 三、典型应用场景

### 1. 判断无向图是否有环（冗余连接）

遍历每条边 `(u, v)`：如果 `unite(u, v)` 返回 `false`，说明 `u` 和 `v` 原本就已经连通，这条边一定会构成环。

### 2. 统计连通分量 / 岛屿数量

把相邻的陆地全部 `unite` 起来，最终剩下的连通块数量就是答案。

### 3. Kruskal 最小生成树

先把所有边按边权从小到大排序，再依次尝试 `unite(u, v)`；合并成功就把这条边加入生成树，直到选满 `n - 1` 条边：

```cpp
#include <algorithm>
#include <vector>
using namespace std;

struct Edge {
    int u, v, w;
};

int kruskal(int n, vector<Edge>& edges) {
    sort(edges.begin(), edges.end(), [](const Edge& a, const Edge& b) {
        return a.w < b.w;
    });

    DSU dsu(n);
    int totalWeight = 0, used = 0;

    for (const auto& e : edges) {
        if (dsu.unite(e.u, e.v)) {
            totalWeight += e.w;
            if (++used == n - 1) break;
        }
    }
    return used == n - 1 ? totalWeight : -1; // -1 表示图不连通
}
```

---

## 四、进阶：带权并查集（维护相对关系）

当题目不仅问「是否在同一集合」，还问「两个元素之间的差值 / 比值 / 敌对关系」（例如 *除法求值*、*食物链*）时，可以额外维护 `weight[x]` 表示节点 `x` 到父节点的权值。

在路径压缩时记得**先递归压缩父节点，再把父节点的权值累加（或累乘）到当前节点**：

```cpp
int find(int x) {
    if (parent[x] != x) {
        int origin = parent[x];
        parent[x] = find(origin);
        weight[x] += weight[origin]; // 乘法关系则改为 *=
    }
    return parent[x];
}
```

---

## 五、复杂度与刷题小贴士

| 操作 | 均摊时间复杂度 | 空间复杂度 |
| --- | --- | --- |
| 初始化 `DSU(n)` | `O(n)` | `O(n)` |
| `find(x)` | `O(α(n)) ≈ O(1)` | `O(1)`（递归栈极浅） |
| `unite(x, y)` | `O(α(n)) ≈ O(1)` | `O(1)` |
| `connected(x, y)` | `O(α(n)) ≈ O(1)` | `O(1)` |

> **小贴士**：
> - 并查集擅长**加边（合并）**，不擅长直接**删边**；遇到「不断删边问连通性」的题，通常可以**离线倒序处理**，把删边转化成加边！
> - 下标如果从 `1` 开始，初始化 `DSU(n + 1)` 即可，注意 `components` 要按实际有效节点数统计。
