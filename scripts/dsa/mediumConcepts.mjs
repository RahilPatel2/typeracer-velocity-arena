// Medium DSA Concepts - Doubly/Circular Lists, Monotonic Stacks, Deques, Hashing,
// BST, AVL, Heaps, Graphs, BFS/DFS, Divide-and-Conquer Sorting, Binary Search variants,
// Recursion, Backtracking, Greedy, Intro DP, Bit Manipulation, Strings, Amortized Analysis.

export const MEDIUM_DSA_CONCEPTS = [
  {
    topic: 'arrays',
    subtopic: 'Prefix Sum',
    s: [
      'A prefix sum array stores cumulative totals from index zero up to each position in the original array.',
      'Precomputing prefix sums takes linear time and linear auxiliary space.',
      'Once built, any contiguous range sum between two indices resolves in constant time via subtraction.',
      'Prefix sums accelerate subarray-sum queries whenever the underlying array does not change frequently.',
    ],
  },
  {
    topic: 'arrays',
    subtopic: 'Suffix Sum',
    s: [
      'A suffix sum array stores cumulative totals from each index through the final element of the array.',
      'Combining prefix and suffix sums answers equilibrium-index and left-versus-right split queries cleanly.',
      'Like prefix sums, construction takes linear time and enables constant-time suffix lookups.',
    ],
  },
  {
    topic: 'arrays',
    subtopic: 'Sliding Window',
    s: [
      'The sliding window technique maintains a dynamic subarray range using two boundary indices.',
      'Expanding the right boundary includes new elements, while advancing the left restores violated constraints.',
      'By updating running aggregates incrementally instead of recomputing sums from scratch, it runs in linear time.',
      'Fixed-size and variable-size windows solve longest-substring and minimum-subarray problems cleanly.',
    ],
  },
  {
    topic: 'arrays',
    subtopic: 'Two-Pointer Technique',
    s: [
      'The two-pointer technique traverses a linear structure with two coordinated indices moving purposefully.',
      'Opposite-end pointers find target pair sums inside sorted arrays in linear time and constant space.',
      'Fast-and-slow pointers partition arrays in place, remove duplicates, and locate linked list cycles.',
    ],
  },
  {
    topic: 'arrays',
    subtopic: 'Kadane Algorithm',
    s: [
      'Kadane\'s algorithm finds the contiguous subarray with the maximum possible sum in linear time.',
      'At each index, it chooses between extending the previous running subarray or starting fresh at the current element.',
      'Tracking both the current best and global best achieves optimal results using only constant extra space.',
      'It handles negative numbers gracefully as long as the global maximum initializes to the first array value.',
    ],
  },
  {
    topic: 'arrays',
    subtopic: 'Jagged Array',
    s: [
      'A jagged array is an array of arrays in which each inner row may hold a different length.',
      'Unlike rectangular matrices, jagged arrays avoid wasting empty slots on uneven row sizes.',
      'They map naturally onto adjacency lists where each vertex has a distinct number of neighbors.',
    ],
  },
  {
    topic: 'linked-lists',
    subtopic: 'Doubly Linked List',
    s: [
      'A doubly linked list stores data alongside two references pointing to the next and previous nodes.',
      'Dual links permit smooth traversal both forward from the head and backward from the tail.',
      'Deleting an arbitrary known node takes constant time without needing to scan for its predecessor.',
      'Each node requires extra memory for the backward pointer and careful updates on both links.',
    ],
  },
  {
    topic: 'linked-lists',
    subtopic: 'Circular Linked List',
    s: [
      'A circular linked list connects the final node back to the head node instead of terminating at null.',
      'Any node serves as a valid starting point to traverse the entire ring in a loop.',
      'Round-robin CPU task scheduling and repeating media playlists fit circular lists naturally.',
      'Traversal loops must check against the starting reference to avoid running infinitely.',
    ],
  },
  {
    topic: 'linked-lists',
    subtopic: 'Sentinel Node',
    s: [
      'A sentinel or dummy node is a placeholder node placed at list boundaries to simplify edge cases.',
      'Using a dummy head eliminates separate conditional branches when inserting or deleting the first element.',
      'Sentinels reduce null-pointer bugs while consuming only constant extra memory.',
    ],
  },
  {
    topic: 'linked-lists',
    subtopic: 'List Reversal',
    s: [
      'Reversing a linked list redirects every next pointer so the original tail becomes the new head.',
      'An iterative reversal tracks previous, current, and next references across one linear pass.',
      'Iterative reversal needs constant extra space, whereas recursive reversal consumes linear call stack space.',
    ],
  },
  {
    topic: 'linked-lists',
    subtopic: 'Floyd Cycle Detection',
    s: [
      'Floyd\'s cycle detection algorithm identifies loops in a linked list using slow and fast pointers.',
      'The slow pointer advances one node per step while the fast pointer advances two nodes per step.',
      'If a cycle exists, the fast pointer laps and meets the slow pointer inside the loop in linear time.',
      'Resetting one pointer to the head and advancing both equally pinpoints the exact cycle entry node.',
    ],
  },
  {
    topic: 'linked-lists',
    subtopic: 'Middle Node and Nth From End',
    s: [
      'Locating the middle node in one pass advances a slow pointer once for every two steps of a fast pointer.',
      'Finding the n-th node from the end separates two pointers by a fixed gap of n nodes before marching together.',
      'Both techniques achieve linear time complexity with constant auxiliary space.',
    ],
  },
  {
    topic: 'stacks',
    subtopic: 'Call Stack',
    s: [
      'The call stack tracks active function invocations using stack frames pushed on entry and popped on return.',
      'Each frame holds local variables, parameter values, and the return address for the caller.',
      'Deep recursive chains consume linear stack memory and can overflow if no base case terminates calls.',
    ],
  },
  {
    topic: 'stacks',
    subtopic: 'Monotonic Stack',
    s: [
      'A monotonic stack maintains elements in strictly increasing or decreasing order from bottom to top.',
      'Incoming items pop any violating elements before being pushed, ensuring each element enters and leaves once.',
      'It solves next-greater-element, stock-span, and largest-rectangle-in-histogram problems in linear time.',
    ],
  },
  {
    topic: 'stacks',
    subtopic: 'Min Stack',
    s: [
      'A min stack supports push, pop, top, and retrieving the minimum stored element all in constant time.',
      'An auxiliary stack tracks the running minimum corresponding to each height of the primary stack.',
      'Storing minimum history avoids linear rescans whenever the current minimum gets popped.',
    ],
  },
  {
    topic: 'stacks',
    subtopic: 'Infix Prefix and Postfix',
    s: [
      'Infix notation writes operators between operands, whereas prefix places them before and postfix places them after.',
      'Postfix expressions eliminate parentheses because operator order is fully encoded in token sequence.',
      'Evaluating a postfix expression scans tokens left to right while pushing numbers onto a stack in linear time.',
      'The shunting-yard algorithm converts infix expressions into postfix form using an operator stack.',
    ],
  },
  {
    topic: 'queues',
    subtopic: 'Circular Queue',
    s: [
      'A circular queue wraps rear and front indices modulo capacity to reuse freed array slots.',
      'Unlike a naive linear array queue, dequeuing does not permanently waste leading empty space.',
      'Enqueue and dequeue execute in constant time with predictable bounded memory usage.',
    ],
  },
  {
    topic: 'queues',
    subtopic: 'Double-Ended Queue (Deque)',
    s: [
      'A deque allows inserting and deleting elements from both the front and the rear in constant time.',
      'Input-restricted deques limit insertions to one end, while output-restricted deques limit deletions to one end.',
      'A monotonic deque powers sliding-window maximum and minimum queries in linear total time.',
    ],
  },
  {
    topic: 'queues',
    subtopic: 'Queue Using Two Stacks',
    s: [
      'A queue can be emulated using an inbox stack for enqueue operations and an outbox stack for dequeue operations.',
      'When the outbox empties, all items pop from the inbox and push into the outbox to reverse order into FIFO.',
      'Each element moves between stacks at most once, yielding constant amortized time per operation.',
    ],
  },
  {
    topic: 'hashing',
    subtopic: 'Hashing and Hash Function',
    s: [
      'Hashing transforms arbitrary keys into fixed-size integer indices using a deterministic hash function.',
      'A well-designed hash function runs quickly and spreads distinct keys uniformly across available buckets.',
      'Uniform distribution minimizes collisions and preserves fast average-case table performance.',
    ],
  },
  {
    topic: 'hashing',
    subtopic: 'Hash Table',
    s: [
      'A hash table stores key-value pairs inside an array of buckets indexed by a hash function.',
      'Insert, delete, and lookup run in constant average time when the load factor remains low and hashing distributes well.',
      'In the worst case where every key collides into one bucket, operations can degrade toward linear time.',
      'Hash maps store key-value associations, while hash sets store only unique keys for membership tests.',
    ],
  },
  {
    topic: 'hashing',
    subtopic: 'Collision Resolution',
    s: [
      'A collision occurs whenever two distinct keys hash to the exact same bucket index.',
      'Separate chaining resolves collisions by storing a linked list or dynamic bucket of entries at each slot.',
      'Open addressing probes alternative slots inside the table itself using linear probing, quadratic probing, or double hashing.',
      'Linear probing enjoys strong cache locality but suffers primary clustering under high load factors.',
    ],
  },
  {
    topic: 'hashing',
    subtopic: 'Load Factor and Rehashing',
    s: [
      'Load factor equals the number of stored entries divided by the total bucket capacity of a hash table.',
      'Once load factor crosses a threshold such as 0.75, collisions rise sharply and lookup slows down.',
      'Rehashing allocates a larger bucket array and reinserts every existing entry using the updated modulus.',
      'Although rehashing costs linear time, infrequent doubling keeps insertion constant amortized.',
    ],
  },
  {
    topic: 'hashing',
    subtopic: 'Frequency Map',
    s: [
      'A frequency map pairs each distinct value or character with the count of times it appears.',
      'Building a frequency table over all elements takes linear average time using a hash map.',
      'Frequency maps power duplicate detection, mode calculation, anagram checks, and voting problems.',
    ],
  },
  {
    topic: 'trees',
    subtopic: 'Binary Search Tree',
    s: [
      'A binary search tree orders keys so every left subtree holds smaller values and every right subtree holds larger values.',
      'Each comparison discards one entire subtree, giving logarithmic search time when the tree remains balanced.',
      'However, inserting already sorted keys into an unbalanced BST produces a skewed chain with linear worst-case time.',
      'An inorder traversal visits all stored keys in strictly sorted ascending order.',
    ],
  },
  {
    topic: 'trees',
    subtopic: 'Tree Traversals',
    s: [
      'Preorder traversal visits the root before its left and right subtrees, which suits cloning or serializing trees.',
      'Inorder traversal visits left subtree, root, and right subtree, yielding sorted output on a binary search tree.',
      'Postorder traversal visits both subtrees before the root, making it ideal for bottom-up deletion or evaluation.',
      'Level-order traversal uses a queue to visit nodes layer by layer from top to bottom.',
    ],
  },
  {
    topic: 'trees',
    subtopic: 'AVL Tree',
    s: [
      'An AVL tree is a self-balancing binary search tree whose node balance factors remain within minus one to plus one.',
      'After insertions or deletions disturb balance, single or double rotations restore logarithmic height immediately.',
      'Left, right, left-right, and right-left rotations preserve the BST ordering invariant.',
      'Strict balancing guarantees logarithmic worst-case search, insertion, and deletion operations.',
    ],
  },
  {
    topic: 'trees',
    subtopic: 'Trie (Prefix Tree)',
    s: [
      'A trie is a rooted tree that stores strings character by character along shared prefix paths.',
      'Lookup and insertion scale linearly with word length rather than the total number of stored words.',
      'Tries power search autocomplete, spell checking, and IP longest-prefix routing tables efficiently.',
    ],
  },
  {
    topic: 'heaps',
    subtopic: 'Binary Heap',
    s: [
      'A binary heap is a complete binary tree satisfying either the min-heap or max-heap ordering property.',
      'In a min-heap, every parent key is smaller than or equal to both of its children.',
      'Because a heap is complete, it packs cleanly into an array using arithmetic child indices without pointers.',
      'Unlike a binary search tree, a heap does not impose left-to-right sorting across sibling subtrees.',
    ],
  },
  {
    topic: 'heaps',
    subtopic: 'Heapify and Sift Operations',
    s: [
      'Insertion appends an element at the end and runs sift-up until the heap property holds in logarithmic time.',
      'Extracting the root swaps in the last element and executes sift-down to restore order in logarithmic time.',
      'Floyd\'s bottom-up build-heap algorithm transforms an unsorted array into a valid heap in linear time.',
    ],
  },
  {
    topic: 'heaps',
    subtopic: 'Priority Queue',
    s: [
      'A priority queue dequeues elements by priority key rather than strictly by arrival timestamp.',
      'Implementing a priority queue with a binary heap yields constant-time peek and logarithmic push and pop.',
      'Dijkstra\'s shortest path algorithm and operating system task schedulers depend heavily on priority queues.',
    ],
  },
  {
    topic: 'graphs',
    subtopic: 'Graph Fundamentals',
    s: [
      'A graph consists of a set of vertices connected by edges representing pairwise relationships.',
      'Directed graphs assign orientation to each edge, while undirected graphs represent symmetric connections.',
      'Weighted graphs attach numerical costs such as distance or latency to every edge.',
      'A directed acyclic graph contains no directed cycles and models dependency ordering cleanly.',
    ],
  },
  {
    topic: 'graphs',
    subtopic: 'Adjacency Matrix vs List',
    s: [
      'An adjacency matrix uses a square grid granting constant-time edge checks at the cost of quadratic vertex memory.',
      'An adjacency list stores each vertex\'s actual neighbors using memory proportional to vertices and edges, ideal for sparse graphs.',
      'Dense graphs favor matrices for quick lookup, whereas real-world road and social networks favor lists.',
    ],
  },
  {
    topic: 'graphs',
    subtopic: 'Breadth-First Search',
    s: [
      'Breadth-first search explores a graph level by level outward from a starting vertex using a queue.',
      'Marking vertices visited upon enqueue prevents reprocessing nodes and avoids infinite loops on cycles.',
      'BFS discovers shortest paths measured by edge count inside any unweighted graph.',
      'Using an adjacency list, BFS runs in linear time relative to vertices and edges and uses space linear in vertices.',
    ],
  },
  {
    topic: 'graphs',
    subtopic: 'Depth-First Search',
    s: [
      'Depth-first search dives as deep as possible along each branch before backtracking to explore siblings.',
      'It executes using either recursion or an explicit stack and completes in linear time relative to vertices and edges on adjacency lists.',
      'DFS detects cycles, locates connected components, and generates topological orderings.',
    ],
  },
  {
    topic: 'graphs',
    subtopic: 'Topological Sorting',
    s: [
      'Topological sorting orders vertices of a directed acyclic graph so every directed edge points forward.',
      'Kahn\'s algorithm tracks in-degrees and repeatedly dequeues vertices with zero remaining prerequisites.',
      'If fewer than V vertices emerge from sorting, the graph necessarily contains a directed cycle.',
    ],
  },
  {
    topic: 'graphs',
    subtopic: 'Bipartite Graph',
    s: [
      'A bipartite graph partitions its vertices into two disjoint sets so every edge crosses between sets.',
      'BFS or DFS two-coloring checks bipartiteness in linear time relative to vertices and edges by confirming no edge links matching colors.',
      'Equivalently, a graph is bipartite if and only if it contains no odd-length cycle.',
    ],
  },
  {
    topic: 'searching',
    subtopic: 'Lower Bound and Upper Bound',
    s: [
      'Lower bound returns the first index whose value is greater than or equal to the target in a sorted array.',
      'Upper bound returns the first index whose value is strictly greater than the target.',
      'Both variants run in logarithmic time and count duplicate occurrences cleanly via index subtraction.',
    ],
  },
  {
    topic: 'searching',
    subtopic: 'Binary Search on Answer',
    s: [
      'Binary search on answer searches over a monotonic range of candidate outcomes instead of array indices.',
      'Each midpoint invokes a feasibility check to decide whether smaller or larger answers remain viable.',
      'This pattern optimizes minimum-capacity, allocation, and scheduling thresholds efficiently.',
    ],
  },
  {
    topic: 'searching',
    subtopic: 'Jump and Interpolation Search',
    s: [
      'Jump search advances across sorted blocks of size square-root n before scanning linearly inside the matching block.',
      'Interpolation search estimates the likely probe position linearly from key values, averaging doubly logarithmic time on uniform data.',
      'Non-uniform skewed data can degrade interpolation search to linear worst-case time.',
    ],
  },
  {
    topic: 'sorting',
    subtopic: 'Merge Sort',
    s: [
      'Merge sort uses divide and conquer to split an array recursively in half, sort each half, and merge them.',
      'Merging two sorted slices linearly produces a guaranteed linearithmic best, average, and worst-case runtime.',
      'Merge sort is stable and excels on linked lists and external disk sorting of massive files.',
      'Standard array-based merge sort requires linear auxiliary temporary space during merging.',
    ],
  },
  {
    topic: 'sorting',
    subtopic: 'Quick Sort',
    s: [
      'Quick sort selects a pivot element and partitions smaller values left and larger values right before recursing.',
      'Balanced partitions yield linearithmic average-case performance with strong cache locality and in-place swaps.',
      'Poor pivots on already sorted inputs can trigger quadratic worst-case time unless randomized or median-of-three pivots are chosen.',
      'Quick sort is typically unstable in standard in-place partitioning implementations.',
    ],
  },
  {
    topic: 'sorting',
    subtopic: 'Heap Sort',
    s: [
      'Heap sort builds a max-heap from the input array and repeatedly extracts the largest item to the unsorted suffix.',
      'It guarantees linearithmic time complexity in best, average, and worst cases while using only constant extra space.',
      'Because heap access patterns jump across indices, heap sort exhibits weaker cache locality than quick sort.',
    ],
  },
  {
    topic: 'sorting',
    subtopic: 'Counting and Radix Sort',
    s: [
      'Counting sort bypasses comparisons by tallying key occurrences across a bounded integer range in time linear in items plus key range.',
      'Radix sort applies a stable digit-by-digit sort from least significant to most significant digit across integers or strings.',
      'Non-comparison sorts break the linearithmic lower bound when key lengths or ranges stay small relative to input size.',
    ],
  },
  {
    topic: 'recursion',
    subtopic: 'Recursion and Base Case',
    s: [
      'Recursion solves a problem by having a function call itself on strictly smaller subproblems.',
      'A base case defines the simplest terminating input that returns immediately without further self-calls.',
      'Without a reachable base case, recursive calls grow the call stack endlessly until overflow crashes execution.',
    ],
  },
  {
    topic: 'recursion',
    subtopic: 'Backtracking',
    s: [
      'Backtracking explores candidate choices incrementally while abandoning any branch that violates problem constraints.',
      'Whenever a partial solution fails, the algorithm undoes its latest decision and tries the next branch.',
      'Pruning invalid subtrees early saves enormous work in N-Queens, Sudoku, and subset generation problems.',
    ],
  },
  {
    topic: 'dynamic-programming',
    subtopic: 'Dynamic Programming',
    s: [
      'Dynamic programming optimizes problems possessing overlapping subproblems and optimal substructure.',
      'Caching computed subproblem results avoids redundant exponential recalculation across recursive trees.',
      'Memoization works top-down via recursion, whereas tabulation fills an iterative table bottom-up.',
      'Choosing compact state definitions keeps both time and memory costs practical on large inputs.',
    ],
  },
  {
    topic: 'dynamic-programming',
    subtopic: 'Coin Change and Fibonacci',
    s: [
      'Naive recursive Fibonacci recomputes identical terms exponentially, whereas dynamic programming reduces it to linear time.',
      'Rolling two previous variables further compresses Fibonacci space complexity down to constant space.',
      'Minimum coin change computes optimal counts bottom-up across every target amount up to the goal sum.',
    ],
  },
  {
    topic: 'greedy',
    subtopic: 'Greedy Algorithm',
    s: [
      'A greedy algorithm selects the locally best option at each step hoping to build a globally optimal solution.',
      'Greedy methods succeed only when problems satisfy both the greedy choice property and optimal substructure.',
      'Activity selection sorts intervals by finish time and picks non-overlapping meetings greedily in linearithmic time.',
      'Exchange arguments formally prove that swapping a greedy choice cannot improve an optimal schedule.',
    ],
  },
  {
    topic: 'greedy',
    subtopic: 'Fractional Knapsack',
    s: [
      'Fractional knapsack allows taking partial items, enabling an optimal greedy fill ordered by value-to-weight ratio.',
      'By contrast, the zero-one knapsack requires whole items and fails greedy strategies, demanding dynamic programming.',
    ],
  },
  {
    topic: 'complexity',
    subtopic: 'Asymptotic Notations',
    s: [
      'Big O describes an asymptotic upper bound limiting worst-case growth for sufficiently large inputs.',
      'Big Omega denotes an asymptotic lower bound capturing minimum steps an algorithm must perform.',
      'Big Theta signifies a tight bound when upper and lower asymptotic growth rates match exactly.',
    ],
  },
  {
    topic: 'complexity',
    subtopic: 'Amortized Analysis',
    s: [
      'Amortized analysis averages the cost of a sequence of operations to reflect realistic long-run performance.',
      'Occasional linear dynamic array resizes average cleanly across many constant-time appends to yield constant amortized time.',
      'This contrasts with worst-case single-operation bounds that judge every operation by its rarest spike.',
    ],
  },
  {
    topic: 'bit-manipulation',
    subtopic: 'Bitwise Operators',
    s: [
      'Bitwise AND, OR, XOR, and NOT manipulate individual binary bits inside integers directly in hardware.',
      'Exclusive OR cancels identical pairs to zero, allowing unpaired-element scans in constant space.',
      'Checking whether a positive integer is a power of two tests whether combining the number with one less using bitwise AND equals zero.',
    ],
  },
  {
    topic: 'bit-manipulation',
    subtopic: 'Shifts and Bit Masks',
    s: [
      'Shifting an integer left by k positions multiplies by two to the k, while shifting right divides by powers of two.',
      'Bit masks isolate, set, clear, or toggle targeted flags packed densely inside a single machine word.',
      'Brian Kernighan\'s algorithm clears the lowest set bit repeatedly to count ones in steps proportional to set bits.',
    ],
  },
  {
    topic: 'strings',
    subtopic: 'Naive String Matching',
    s: [
      'Naive pattern matching slides a pattern of length m across text of length n comparing characters one offset at a time.',
      'Its worst-case complexity is proportional to text length times pattern length when long repeated prefixes mismatch near the end.',
      'Algorithms such as KMP and the Z algorithm eliminate redundant re-comparisons to achieve linear matching proportional to text plus pattern length.',
    ],
  },
];
