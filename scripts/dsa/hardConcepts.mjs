// Hard DSA Concepts — Red-Black/Splay/B/B+ Trees, Segment/Fenwick/Sparse Table,
// Suffix Structures, DSU, Dijkstra/Bellman-Ford/Floyd-Warshall/Prim/Kruskal/SCC/Bridges,
// Advanced DP, KMP/Z/Rabin-Karp, Bloom Filter, Skip List, Treap, LRU/LFU, HLD/Centroid,
// Wavelet/Interval/KD/Quad/Merkle Trees, Master Theorem & Accounting/Potential Method.

export const HARD_DSA_CONCEPTS = [
  {
    topic: 'trees',
    subtopic: 'Red-Black Tree',
    s: [
      'A red-black tree is a self-balancing binary search tree encoding color bits on nodes to maintain logarithmic height.',
      'Every node is colored red or black, the root is black, and no red node may possess a red child.',
      'Every root-to-null path carries an identical count of black nodes, bounding total height to at most 2 log(n + 1).',
      'Compared with AVL trees, red-black trees permit slightly taller heights to execute fewer rotations during updates.',
      'Standard ordered map and set implementations frequently rely on red-black trees for O(log n) guarantees.',
    ],
  },
  {
    topic: 'trees',
    subtopic: 'Splay Tree',
    s: [
      'A splay tree is a self-adjusting binary search tree that rotates every accessed node straight to the root via splaying.',
      'Zig, zig-zig, and zig-zag rotation sequences reshape visited paths so recently queried keys sit near the top.',
      'Individual operations may occasionally take O(n) time, yet any sequence of m operations runs in O(m log n) amortized time.',
      'Splay trees excel under skewed temporal access patterns without storing extra height or color metadata.',
    ],
  },
  {
    topic: 'trees',
    subtopic: 'B-Tree and B+ Tree',
    s: [
      'A B-tree is a balanced multi-way search tree tailored to minimize expensive block reads on disks and SSDs.',
      'Each internal node holds many sorted keys and high branching factor, keeping tree height remarkably shallow.',
      'A B+ tree stores all actual record payloads inside leaf nodes linked sequentially for blazing range scans.',
      'Relational database indexes rely overwhelmingly on B+ trees to combine O(log n) point lookups with sequential scans.',
    ],
  },
  {
    topic: 'advanced-structures',
    subtopic: 'Segment Tree',
    s: [
      'A segment tree is a binary tree structure answering associative range queries and point updates efficiently.',
      'Each internal node aggregates values across its covered interval while leaves map directly to array elements.',
      'Construction runs in O(n) time using roughly 4n storage slots inside a flat array layout.',
      'Both point updates and arbitrary range-sum, minimum, or maximum queries finish in O(log n) time.',
      'Lazy propagation defers pending range updates inside internal nodes until descendants are visited, preserving O(log n) range updates.',
    ],
  },
  {
    topic: 'advanced-structures',
    subtopic: 'Fenwick Tree (BIT)',
    s: [
      'A Fenwick tree or binary indexed tree computes prefix sums and point updates inside a compact array of size n.',
      'Each index stores the sum over a power-of-two interval determined by isolating its lowest set bit.',
      'Both point updates and prefix queries navigate bit jumps in O(log n) time with smaller constants than segment trees.',
      'Unlike general segment trees, basic Fenwick trees require invertible operations such as addition for arbitrary range queries.',
    ],
  },
  {
    topic: 'advanced-structures',
    subtopic: 'Sparse Table',
    s: [
      'A sparse table precomputes answers over power-of-two intervals to answer static range queries rapidly.',
      'Preprocessing requires O(n log n) time and O(n log n) memory across logarithmic jump levels.',
      'Idempotent queries like range minimum or GCD overlap two blocks to execute in strict O(1) time.',
      'Because updates would force costly table rebuilds, sparse tables suit immutable arrays exclusively.',
    ],
  },
  {
    topic: 'advanced-structures',
    subtopic: 'Disjoint Set Union',
    s: [
      'Disjoint Set Union maintains a collection of non-overlapping sets supporting efficient find and union queries.',
      'Path compression flattens parent links directly toward the root representative whenever find traverses a chain.',
      'Union by rank or size attaches the shallower or smaller tree underneath the taller or larger root.',
      'Combining both optimizations achieves O(alpha(n)) amortized time per operation, where alpha is the inverse Ackermann function.',
      'Kruskal’s minimum spanning tree algorithm relies on DSU to reject cycle-forming edges swiftly.',
    ],
  },
  {
    topic: 'graphs',
    subtopic: 'Dijkstra Algorithm',
    s: [
      'Dijkstra’s algorithm computes shortest paths from a single source across graphs with non-negative edge weights.',
      'A min-priority queue repeatedly extracts the unsettled vertex with the smallest tentative distance and relaxes outgoing edges.',
      'With binary heaps and adjacency lists, Dijkstra runs in O((V + E) log V) time.',
      'Negative edge weights violate the greedy finality assumption, allowing previously settled distances to shrink incorrectly.',
    ],
  },
  {
    topic: 'graphs',
    subtopic: 'Bellman-Ford Algorithm',
    s: [
      'Bellman-Ford computes single-source shortest paths accurately even when graphs contain negative edge weights.',
      'It relaxes every directed edge up to V minus one full passes across the entire graph in O(V times E) time.',
      'One extra relaxation pass detects negative-weight cycles reachable from the source if any distance shrinks further.',
    ],
  },
  {
    topic: 'graphs',
    subtopic: 'Floyd-Warshall Algorithm',
    s: [
      'Floyd-Warshall solves all-pairs shortest paths using dynamic programming over intermediate vertex indices.',
      'Three nested loops test whether routing from i to j through vertex k improves the current best distance.',
      'It requires O(V^3) time and O(V^2) space, making it ideal for small dense graphs and negative-cycle checks.',
    ],
  },
  {
    topic: 'graphs',
    subtopic: 'Prim and Kruskal MST',
    s: [
      'A minimum spanning tree connects all vertices of an undirected weighted graph without cycles at minimum total weight.',
      'Prim’s algorithm grows one tree outward from a starting vertex by extracting the cheapest crossing edge via a priority queue.',
      'Kruskal’s algorithm sorts all edges ascending by weight and merges disconnected components using Disjoint Set Union.',
      'Both greedy algorithms run in O(E log V) time on sparse graphs and produce globally optimal spanning trees.',
    ],
  },
  {
    topic: 'graphs',
    subtopic: 'Strongly Connected Components',
    s: [
      'A strongly connected component is a maximal subgraph in which every vertex reaches every other vertex along directed paths.',
      'Kosaraju’s algorithm locates SCCs in O(V + E) time using two DFS passes on the graph and its transpose.',
      'Tarjan’s algorithm finds all SCCs in one DFS pass by tracking discovery timestamps and low-link values on a stack.',
      'Condensing every SCC into a single supernode transforms any directed graph into a directed acyclic graph.',
    ],
  },
  {
    topic: 'graphs',
    subtopic: 'Bridges and Articulation Points',
    s: [
      'A bridge is an undirected edge whose removal increases the number of connected components in a graph.',
      'An articulation point is a vertex whose removal disconnects part of the graph into separate components.',
      'Tarjan’s DFS low-link method identifies all bridges and articulation points in O(V + E) linear time.',
    ],
  },
  {
    topic: 'dynamic-programming',
    subtopic: '0/1 and Unbounded Knapsack',
    s: [
      'The 0/1 knapsack problem maximizes total value under a weight limit when each item may be chosen at most once.',
      'Tabulation fills an n by W state grid in O(nW) pseudo-polynomial time, compressible to a 1D reverse-iterated array.',
      'Unbounded knapsack permits reusing each item unlimited times and iterates capacity forward to allow self-transitions.',
    ],
  },
  {
    topic: 'dynamic-programming',
    subtopic: 'Longest Common Subsequence',
    s: [
      'Longest common subsequence computes the longest ordered sequence shared by two strings without requiring contiguity.',
      'Matching characters advance diagonally by one plus the prior prefix length, while mismatches take the larger neighbor.',
      'Standard tabulation runs in O(n times m) time and shrinks memory to O(min(n, m)) when only the length is needed.',
    ],
  },
  {
    topic: 'dynamic-programming',
    subtopic: 'Longest Increasing Subsequence',
    s: [
      'Longest increasing subsequence finds the longest strictly ascending subsequence hidden inside an array.',
      'A direct dynamic programming transition checks all prior smaller elements in O(n^2) time.',
      'Maintaining minimal tail values with binary search optimizes computation cleanly down to O(n log n) time.',
    ],
  },
  {
    topic: 'dynamic-programming',
    subtopic: 'Edit Distance',
    s: [
      'Levenshtein edit distance measures the minimum insertions, deletions, and substitutions converting one string into another.',
      'Each DP cell evaluates those three transitions against neighboring prefixes in O(n times m) time.',
      'Spell checkers, DNA sequence aligners, and diff utilities apply edit distance to quantify similarity precisely.',
    ],
  },
  {
    topic: 'dynamic-programming',
    subtopic: 'Matrix Chain and Interval DP',
    s: [
      'Interval DP defines states over contiguous subranges and iterates splits by increasing interval length.',
      'Matrix chain multiplication chooses parenthesizations minimizing total scalar multiplications in O(n^3) time.',
      'Balloon bursting and optimal binary search tree construction follow identical interval-splitting structure.',
    ],
  },
  {
    topic: 'dynamic-programming',
    subtopic: 'Bitmask and Tree DP',
    s: [
      'Bitmask DP encodes small subsets of visited items inside integer bits to handle permutations efficiently.',
      'Held-Karp solves the traveling salesperson problem in O(n^2 times 2^n) time instead of naive O(n!) enumeration.',
      'Tree DP computes parent answers recursively from aggregated child subtree states during a postorder DFS.',
    ],
  },
  {
    topic: 'string-algorithms',
    subtopic: 'KMP Algorithm',
    s: [
      'Knuth-Morris-Pratt matches a pattern against text in guaranteed O(n + m) time without shifting the text pointer backward.',
      'It precomputes a longest-proper-prefix-suffix table encoding how far the pattern safely reuses matched prefixes.',
      'Whenever a mismatch occurs, the pattern index falls back using the LPS value rather than restarting at zero.',
    ],
  },
  {
    topic: 'string-algorithms',
    subtopic: 'Z Algorithm',
    s: [
      'The Z algorithm computes an array where entry i records the longest prefix matching the substring starting at i.',
      'Maintaining a rightmost matched Z-box reuses earlier comparisons to finish in strict O(n) linear time.',
      'Concatenating pattern, a unique sentinel, and text locates every exact match wherever Z equals pattern length.',
    ],
  },
  {
    topic: 'string-algorithms',
    subtopic: 'Rabin-Karp Rolling Hash',
    s: [
      'Rabin-Karp compares numeric rolling hashes of text windows against the pattern hash in O(1) per shift.',
      'Removing the outgoing leftmost character and appending the incoming character updates the hash incrementally.',
      'Average-case matching runs in O(n + m) time, though explicit character checks guard against spurious hash collisions.',
    ],
  },
  {
    topic: 'string-algorithms',
    subtopic: 'Suffix Array and Automaton',
    s: [
      'A suffix array stores starting indices of all suffixes sorted lexicographically inside compact linear memory.',
      'Pairing a suffix array with an LCP array answers distinct-substring and repeated-pattern queries swiftly.',
      'A suffix automaton is the minimal deterministic finite automaton recognizing every substring in O(n) states.',
    ],
  },
  {
    topic: 'advanced-structures',
    subtopic: 'Bloom Filter',
    s: [
      'A Bloom filter is a probabilistic bit-array set using k independent hash functions for compact membership tests.',
      'It never produces false negatives, yet hash overlaps permit controllable false-positive matches.',
      'Database engines query Bloom filters before touching disk to skip nonexistent keys instantaneously.',
    ],
  },
  {
    topic: 'advanced-structures',
    subtopic: 'Skip List',
    s: [
      'A skip list layers probabilistic express lanes over a sorted linked list to bypass sequential node scans.',
      'Random coin flips promote nodes to higher levels, yielding O(log n) expected search, insert, and delete times.',
      'Lock-free concurrent skip lists often substitute for balanced trees inside in-memory storage engines.',
    ],
  },
  {
    topic: 'advanced-structures',
    subtopic: 'Treap',
    s: [
      'A treap fuses a binary search tree on keys with a binary heap ordering on randomly assigned priorities.',
      'Random priorities keep expected height O(log n) with straightforward split and merge operations.',
      'Implicit treaps index sequences dynamically to support range reversals and cuts in logarithmic expected time.',
    ],
  },
  {
    topic: 'advanced-structures',
    subtopic: 'LRU and LFU Cache',
    s: [
      'An LRU cache evicts the least recently used entry by pairing a hash map with a doubly linked list for O(1) operations.',
      'Every access unlinks the node and moves it to the head so the tail always identifies the stalest entry.',
      'An LFU cache tracks access counts inside frequency-bucketed doubly linked lists to evict the least frequently requested key.',
    ],
  },
  {
    topic: 'advanced-structures',
    subtopic: 'Heavy-Light and Centroid Decomposition',
    s: [
      'Heavy-light decomposition partitions tree edges into heavy and light chains so any path crosses O(log n) chains.',
      'Flattening heavy chains onto a segment tree answers arbitrary tree path queries and updates in O(log^2 n) time.',
      'Centroid decomposition recursively splits trees at balanced center vertices to solve path-counting queries in O(n log n) time.',
    ],
  },
  {
    topic: 'advanced-structures',
    subtopic: 'Persistent Segment Tree',
    s: [
      'A persistent segment tree preserves every historical version by copying only O(log n) nodes along updated paths.',
      'Unchanged subtrees remain shared immutably across versions, avoiding full O(n) snapshots per write.',
      'Persistent trees resolve k-th smallest element inside arbitrary subarray ranges cleanly in O(log n) time.',
    ],
  },
  {
    topic: 'advanced-structures',
    subtopic: 'Spatial and Cryptographic Trees',
    s: [
      'A k-d tree partitions k-dimensional coordinates cyclically along alternating axes to accelerate nearest-neighbor lookups.',
      'A quadtree recursively divides two-dimensional regions into four quadrants for collision checks and map indexing.',
      'A Merkle tree hashes leaf blocks upward into one root digest enabling logarithmic integrity proofs across distributed replicas.',
      'An interval tree augments a balanced BST with subtree maximum endpoints to retrieve overlapping ranges efficiently.',
    ],
  },
  {
    topic: 'complexity',
    subtopic: 'Master Theorem',
    s: [
      'The Master theorem solves divide-and-conquer recurrences of the form T(n) = aT(n/b) + f(n) directly.',
      'Comparing f(n) against the critical leaf exponent log base b of a determines which level dominates runtime.',
      'Merge sort yields T(n) = 2T(n/2) + O(n), falling into the balanced case for O(n log n) total cost.',
    ],
  },
  {
    topic: 'complexity',
    subtopic: 'Accounting and Potential Method',
    s: [
      'The accounting method assigns artificial amortized charges to operations, banking surplus credit for rare spikes.',
      'The potential method defines a mathematical energy function mapping data structure state to stored prepaid work.',
      'Both rigorous techniques prove O(1) amortized costs for dynamic table doubling and multi-pop stacks.',
    ],
  },
  {
    topic: 'complexity',
    subtopic: 'Time-Space Tradeoff',
    s: [
      'Time-space trade-offs invest additional memory via caches, indexes, or precomputed tables to slash query latency.',
      'Conversely, in-place algorithms and streaming sketches sacrifice convenience or extra speed to respect tight memory bounds.',
      'Engineering optimal systems chooses points along that curve calibrated to real workload bottlenecks.',
    ],
  },
  {
    topic: 'sorting',
    subtopic: 'Tim Sort and Intro Sort',
    s: [
      'Tim sort detects existing sorted runs, pads short runs with insertion sort, and merges them adaptively in O(n log n) worst time.',
      'Intro sort begins with quick sort, switches to heap sort when recursion deepens excessively, and finishes small slices with insertion sort.',
      'Both hybrids combine real-world speed with airtight worst-case guarantees inside modern standard libraries.',
    ],
  },
  {
    topic: 'sorting',
    subtopic: 'External Sorting',
    s: [
      'External sorting handles datasets exceeding available RAM by splitting input into sorted chunks written temporarily to disk.',
      'A k-way merge powered by a min-heap combines those sorted disk runs sequentially using bounded memory.',
      'Minimizing disk seeks and maximizing sequential reads dominates real external-sort throughput.',
    ],
  },
  {
    topic: 'recursion',
    subtopic: 'Tail Recursion and Mutual Recursion',
    s: [
      'Tail recursion places the recursive call as the final executable action, allowing optimizing compilers to reuse one stack frame.',
      'Mutual recursion occurs when two or more functions invoke one another cyclically until a shared base condition holds.',
      'Direct recursion calls itself, whereas indirect recursion delegates through at least one intermediary routine.',
    ],
  },
  {
    topic: 'recursion',
    subtopic: 'Constraint Satisfaction',
    s: [
      'Constraint satisfaction assigns variables within legal domains while enforcing problem rules simultaneously.',
      'Backtracking combined with forward checking and MRV heuristics prunes doomed assignments long before leaf depth.',
      'Sudoku solving, graph coloring, and exam timetabling exemplify real constraint-satisfaction search.',
    ],
  },
  {
    topic: 'advanced-structures',
    subtopic: 'Wavelet Tree',
    s: [
      'A wavelet tree partitions sequence alphabets recursively by value range into compact bit vectors per level.',
      'Supporting rank queries on each bit vector answers range quantile, frequency, and count queries in O(log sigma) time.',
      'Wavelet trees unify compressed string indexing with multidimensional point-counting structures.',
    ],
  },
  {
    topic: 'operations',
    subtopic: 'Relaxation, Pruning, and Memoization',
    s: [
      'Edge relaxation tests whether routing through an intermediate vertex yields a strictly shorter known path distance.',
      'Pruning discards entire unpromising search subtrees early whenever partial states violate optimality or constraints.',
      'Memoizing caches pure recursive outputs keyed by state parameters so identical subproblems execute once.',
      'Tabulating populates state arrays iteratively in dependency order to eliminate recursion stack overhead entirely.',
    ],
  },
];
