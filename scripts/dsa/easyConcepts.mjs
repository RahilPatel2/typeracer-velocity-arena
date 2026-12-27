// Easy DSA Concepts - Fundamentals, Arrays, Strings, Linked Lists, Stacks, Queues,
// Basic Trees, Basic Searching, Basic Sorting, Basic Complexity, Basic Operations.
// Every sentence is declarative, textbook-accurate, and free of questions or headings.

export const EASY_DSA_CONCEPTS = [
  {
    topic: 'fundamentals',
    subtopic: 'Data',
    s: [
      'Data represents raw facts, values, or symbols that a computer can store and process.',
      'By itself, raw data such as a single number carries little context until it is interpreted.',
      'Numbers, characters, dates, and boolean flags are all common examples of data.',
      'Programs receive data as input, transform it with logic, and produce output values.',
    ],
  },
  {
    topic: 'fundamentals',
    subtopic: 'Information',
    s: [
      'Information is processed data that has been organized into a meaningful and useful form.',
      'A list of raw test scores becomes information once averages and rankings are computed.',
      'Meaningful context transforms scattered symbols into actionable results for a reader.',
    ],
  },
  {
    topic: 'fundamentals',
    subtopic: 'Data Structure',
    s: [
      'A data structure is an organized way of storing and managing data in computer memory.',
      'Choosing an appropriate data structure makes accessing, inserting, and updating elements more efficient.',
      'Common categories include linear structures like arrays and non-linear structures like trees.',
      'Each structure balances memory overhead against the speed of its core operations.',
      'Well-chosen structures simplify program logic and prevent unnecessary work on large inputs.',
    ],
  },
  {
    topic: 'fundamentals',
    subtopic: 'Abstract Data Type',
    s: [
      'An abstract data type defines the logical behavior and operations of a structure without specifying its implementation.',
      'A stack abstract data type specifies push, pop, and peek whether it uses an array or linked list internally.',
      'Separating interface from implementation lets programmers swap underlying storage safely.',
    ],
  },
  {
    topic: 'fundamentals',
    subtopic: 'Primitive Data Types',
    s: [
      'Primitive data types are basic built-in types directly supported by a programming language.',
      'Common primitive types include integers, floating-point numbers, characters, and booleans.',
      'Each primitive value typically occupies a fixed number of bytes in memory.',
      'Non-primitive structures such as arrays and trees are constructed by combining primitive values.',
    ],
  },
  {
    topic: 'fundamentals',
    subtopic: 'Linear Data Structure',
    s: [
      'A linear data structure arranges its elements sequentially, one after another.',
      'Every element except the first has a single predecessor, and every element except the last has a single successor.',
      'Arrays, linked lists, stacks, and queues are standard examples of linear data structures.',
      'Sequential layout generally makes single-pass traversal straightforward with one loop.',
    ],
  },
  {
    topic: 'fundamentals',
    subtopic: 'Non-Linear Data Structure',
    s: [
      'A non-linear data structure connects elements hierarchically or in arbitrary networks rather than a single sequence.',
      'Trees and graphs are classic non-linear structures where one element may relate to multiple others.',
      'Because relationships branch outward, traversal requires strategies such as depth-first or breadth-first search.',
    ],
  },
  {
    topic: 'fundamentals',
    subtopic: 'Static Data Structure',
    s: [
      'A static data structure has a fixed memory size determined at creation or compile time.',
      'A fixed-size array is the most common static structure because its capacity cannot expand automatically.',
      'Predictable memory layout avoids frequent reallocation but can waste space or run out of capacity.',
    ],
  },
  {
    topic: 'fundamentals',
    subtopic: 'Dynamic Data Structure',
    s: [
      'A dynamic data structure can grow or shrink in memory while a program executes.',
      'Linked lists and resizable arrays adjust their storage as elements are inserted or removed.',
      'Dynamic sizing uses memory more flexibly though resizing or pointers add modest overhead.',
    ],
  },
  {
    topic: 'fundamentals',
    subtopic: 'Contiguous Memory Allocation',
    s: [
      'Contiguous memory allocation places all elements of a structure inside one unbroken block of memory addresses.',
      'Arrays rely on contiguous layout so any element address can be computed in constant time from its index.',
      'Modern CPU caches also benefit from contiguous blocks through strong spatial locality.',
    ],
  },
  {
    topic: 'fundamentals',
    subtopic: 'Non-Contiguous Memory Allocation',
    s: [
      'Non-contiguous memory allocation stores individual elements at separate locations scattered across memory.',
      'Linked lists and trees use references or pointers to connect nodes allocated in different addresses.',
      'This approach avoids needing a single large free block when the total dataset grows.',
    ],
  },
  {
    topic: 'fundamentals',
    subtopic: 'Pointer',
    s: [
      'A pointer is a variable that stores the memory address of another variable or object.',
      'Following a pointer lets a program read or modify data stored indirectly at that address.',
      'Pointers enable dynamic structures such as linked lists, trees, and adjacency lists.',
      'Careless pointer handling can cause null dereferences or unintended memory corruption.',
    ],
  },
  {
    topic: 'fundamentals',
    subtopic: 'Node',
    s: [
      'A node is an individual unit in a data structure that holds data and may contain references to other nodes.',
      'In a singly linked list, each node stores a value and a next pointer.',
      'In a binary tree, a node stores a value along with references to its left and right children.',
      'Linking nodes dynamically lets complex collections expand one unit at a time.',
    ],
  },
  {
    topic: 'fundamentals',
    subtopic: 'Reference',
    s: [
      'A reference acts as an alias or managed handle pointing to an object stored elsewhere in memory.',
      'Unlike raw pointers, managed references typically prohibit arbitrary address arithmetic for safety.',
      'Passing a reference to a large object avoids copying its entire contents during a function call.',
    ],
  },
  {
    topic: 'fundamentals',
    subtopic: 'Indexing',
    s: [
      'Indexing locates an element directly using its integer position inside an ordered collection.',
      'Most programming languages use zero-based indexing, so the first element sits at position zero.',
      'Direct index calculation allows arrays to access any element in constant time.',
    ],
  },
  {
    topic: 'fundamentals',
    subtopic: 'Traversal',
    s: [
      'Traversal is the operation of visiting each element in a data structure systematically.',
      'Linear structures are usually traversed from start to end using a single loop.',
      'Hierarchical structures require ordered schemes such as preorder, inorder, postorder, or level-order traversal.',
      'Printing, counting, and summing values all rely on traversing the stored elements.',
    ],
  },
  {
    topic: 'fundamentals',
    subtopic: 'Insertion and Deletion',
    s: [
      'Insertion adds a new element into a data structure at a specified or appropriate position.',
      'Deletion removes an existing element from a data structure while preserving its structural rules.',
      'In a contiguous array, inserting or deleting near the front requires shifting subsequent elements.',
      'In a linked list, updating pointers inserts or removes a node quickly once its neighbor is known.',
    ],
  },
  {
    topic: 'fundamentals',
    subtopic: 'Iteration',
    s: [
      'Iteration repeats a block of instructions using loop constructs such as for or while loops.',
      'Iterative algorithms keep state inside explicit variables without adding recursive call stack frames.',
      'For simple linear scans, iteration generally consumes constant auxiliary space.',
    ],
  },
  {
    topic: 'fundamentals',
    subtopic: 'Mutable and Immutable Data',
    s: [
      'Mutable data can be modified in place after it is created, whereas immutable data cannot change once constructed.',
      'Modifying an immutable string creates a new string object instead of altering the original characters.',
      'Immutability simplifies reasoning in concurrent programs because shared values remain constant.',
    ],
  },
  {
    topic: 'fundamentals',
    subtopic: 'Algorithm',
    s: [
      'An algorithm is a finite, well-defined sequence of instructions used to solve a specific problem.',
      'A valid algorithm takes zero or more inputs, produces at least one output, and terminates reliably.',
      'Clear and unambiguous steps ensure an algorithm executes identically across valid inputs.',
      'Algorithm efficiency is commonly measured by time complexity and space complexity as input grows.',
    ],
  },
  {
    topic: 'arrays',
    subtopic: 'Array',
    s: [
      'An array is a linear data structure that stores elements of the same type in contiguous memory locations.',
      'Each element is identified by an integer index representing its offset from the beginning of the array.',
      'Because memory addresses can be computed directly from an index, element lookup runs in constant time.',
      'Inserting or deleting in the middle requires shifting neighboring elements, which takes linear time.',
      'Arrays form the building block for matrices, hash table buckets, and binary heaps.',
    ],
  },
  {
    topic: 'arrays',
    subtopic: 'One-Dimensional Array',
    s: [
      'A one-dimensional array stores a single sequential row of elements accessed through one index.',
      'Storing daily temperatures or student test scores works naturally inside a one-dimensional array.',
      'Scanning every entry from index zero to length minus one takes linear time.',
    ],
  },
  {
    topic: 'arrays',
    subtopic: 'Two-Dimensional Array',
    s: [
      'A two-dimensional array organizes data into rows and columns, accessed using two indices.',
      'Grids, spreadsheets, game boards, and image pixels map cleanly onto a two-dimensional array.',
      'Traversing every cell in an r by c matrix visits r times c elements in total.',
    ],
  },
  {
    topic: 'arrays',
    subtopic: 'Static vs Dynamic Array',
    s: [
      'A static array keeps a fixed capacity chosen at creation, while a dynamic array resizes automatically when full.',
      'When a dynamic array runs out of room, it typically allocates a larger block such as double the capacity and copies elements over.',
      'Although an individual resize costs linear time, appending at the end runs in constant amortized time.',
      'Dynamic arrays combine fast random access with flexible runtime growth.',
    ],
  },
  {
    topic: 'arrays',
    subtopic: 'Array Bounds',
    s: [
      'Array bounds define the valid range of indices from zero up to length minus one.',
      'Attempting to read or write outside those valid indices is an out-of-bounds access error.',
      'Managed languages throw runtime exceptions, while low-level languages risk corrupting adjacent memory.',
    ],
  },
  {
    topic: 'arrays',
    subtopic: 'Subarray and Subsequence',
    s: [
      'A subarray is a contiguous slice of elements taken from an array without skipping positions.',
      'A subsequence preserves the original relative order of elements while allowing intermediate elements to be skipped.',
      'Every subarray qualifies as a subsequence, but most subsequences are not contiguous subarrays.',
      'Distinguishing the two prevents major logic mistakes in array and dynamic programming problems.',
    ],
  },
  {
    topic: 'arrays',
    subtopic: 'Array Reversal',
    s: [
      'Array reversal rearranges elements so the first item becomes last and the last becomes first.',
      'Using two pointers starting at opposite ends swaps mirrored pairs inward in linear time.',
      'Because swaps occur directly inside the existing array, reversal needs only constant auxiliary space.',
    ],
  },
  {
    topic: 'arrays',
    subtopic: 'Array Rotation',
    s: [
      'Array rotation shifts elements cyclically to the left or right by a specified number of positions.',
      'Elements pushed past one boundary wrap back around to the opposite end of the array.',
      'Reversing three array segments performs an in-place rotation in linear time and constant extra space.',
    ],
  },
  {
    topic: 'arrays',
    subtopic: 'In-Place Operation',
    s: [
      'An in-place operation transforms data directly within its original memory buffer using constant extra space.',
      'Reversing an array by swapping opposing indices works completely in place.',
      'In-place methods conserve memory when processing massive datasets under strict RAM budgets.',
    ],
  },
  {
    topic: 'arrays',
    subtopic: 'Out-of-Place Operation',
    s: [
      'An out-of-place operation allocates separate memory to store the transformed output while leaving the original intact.',
      'Merge sort traditionally operates out of place because merging halves uses an auxiliary temporary array.',
      'Extra memory often simplifies logic and preserves unmodified input references safely.',
    ],
  },
  {
    topic: 'arrays',
    subtopic: 'Sparse Array',
    s: [
      'A sparse array is an array in which most stored positions contain zero or default empty values.',
      'Storing only non-zero entries alongside their indices saves substantial memory on large sparse datasets.',
    ],
  },
  {
    topic: 'strings',
    subtopic: 'String',
    s: [
      'A string is an ordered sequence of characters used to represent words, sentences, and text.',
      'Characters inside a string can be inspected by index in constant time in most implementations.',
      'Many languages treat strings as immutable, so concatenation creates a fresh character buffer.',
      'String processing underpins search engines, text editors, compilers, and network protocols.',
    ],
  },
  {
    topic: 'strings',
    subtopic: 'Substring',
    s: [
      'A substring is a contiguous sequence of characters appearing inside a larger string.',
      'For example, the word race is a substring inside the word typeracer.',
      'Extracting a slice copies each character in the range and takes time and space proportional to slice length.',
    ],
  },
  {
    topic: 'strings',
    subtopic: 'Palindrome',
    s: [
      'A palindrome is a string that reads identically forward and backward when compared symmetrically.',
      'Words such as level, radar, and civic are classic single-word palindromes.',
      'Two pointers moving inward from both ends verify whether a string is a palindrome in linear time.',
    ],
  },
  {
    topic: 'strings',
    subtopic: 'Anagram',
    s: [
      'An anagram is formed by rearranging all characters of one string to produce another string.',
      'The words listen and silent are anagrams because they contain the exact same character counts.',
      'Comparing frequency arrays or sorting both strings checks anagrams accurately.',
    ],
  },
  {
    topic: 'strings',
    subtopic: 'Prefix and Suffix',
    s: [
      'A prefix is a substring anchored at the beginning of a string, while a suffix ends at its final character.',
      'Every string of length n contains n non-empty prefixes and n non-empty suffixes.',
      'Autocomplete engines match typed prefixes rapidly using specialized prefix trees.',
    ],
  },
  {
    topic: 'linked-lists',
    subtopic: 'Linked List',
    s: [
      'A linked list is a linear data structure made up of nodes connected through pointers or references.',
      'Unlike arrays, nodes do not need to reside in contiguous memory locations.',
      'Accessing a specific element requires starting at the head and following links sequentially in linear time.',
      'Inserting or removing a node at the head executes in constant time by updating one pointer.',
      'Each node trades extra memory for its pointer in exchange for flexible dynamic sizing.',
    ],
  },
  {
    topic: 'linked-lists',
    subtopic: 'Singly Linked List',
    s: [
      'A singly linked list links each node to only one neighbor through a single next pointer.',
      'Traversal moves strictly forward from the head pointer toward the final null terminator.',
      'Using only one pointer per node keeps memory overhead smaller than a doubly linked list.',
    ],
  },
  {
    topic: 'linked-lists',
    subtopic: 'Head and Tail Pointer',
    s: [
      'The head pointer holds a reference to the first node in a linked list.',
      'The tail pointer keeps a direct reference to the final node, enabling constant-time appending at the end.',
      'When a list becomes empty, both head and tail pointers point to null.',
    ],
  },
  {
    topic: 'stacks',
    subtopic: 'Stack',
    s: [
      'A stack is a linear data structure that follows the Last In, First Out principle.',
      'The most recently added element is always the first element removed from the top.',
      'Core operations include push to insert, pop to remove, and peek to view the top element.',
      'Push, pop, and peek all execute in constant time in standard implementations.',
      'Text editor undo histories and browser back buttons naturally use stack ordering.',
    ],
  },
  {
    topic: 'stacks',
    subtopic: 'Stack Overflow and Underflow',
    s: [
      'Stack overflow occurs when a push operation exceeds the maximum capacity of a bounded stack.',
      'Stack underflow happens when a program tries to pop or peek from an empty stack.',
      'Unbounded recursion without a working base case commonly triggers a call stack overflow.',
    ],
  },
  {
    topic: 'stacks',
    subtopic: 'Balanced Parentheses',
    s: [
      'Checking balanced parentheses verifies that every opening bracket matches a corresponding closing bracket in order.',
      'A stack pushes each opening symbol and pops to confirm matches whenever a closing symbol arrives.',
      'The expression is balanced only when every pair matches and the stack ends completely empty.',
    ],
  },
  {
    topic: 'queues',
    subtopic: 'Queue',
    s: [
      'A queue is a linear data structure that follows the First In, First Out principle.',
      'Elements join at the rear through enqueue and leave from the front through dequeue.',
      'Print job queues, checkout lines, and task schedulers model fair FIFO ordering.',
      'Both enqueue and dequeue operate in constant time in a linked list or circular array queue.',
    ],
  },
  {
    topic: 'queues',
    subtopic: 'Queue Overflow and Underflow',
    s: [
      'Queue overflow occurs when enqueue is called on a fixed-size queue that has no free slots.',
      'Queue underflow happens when dequeue or peek is attempted while the queue holds zero elements.',
      'Checking current size before modifying the queue prevents both boundary errors cleanly.',
    ],
  },
  {
    topic: 'trees',
    subtopic: 'Tree',
    s: [
      'A tree is a hierarchical non-linear data structure composed of nodes connected by directed edges.',
      'Every non-empty tree has a single root node with no parent and branching subtrees underneath.',
      'File system folders, organization charts, and web document trees follow tree organization.',
      'A connected tree containing n nodes always contains exactly n minus one edges.',
    ],
  },
  {
    topic: 'trees',
    subtopic: 'Tree Terminology',
    s: [
      'A leaf node has zero children, whereas an internal node has at least one child beneath it.',
      'The depth of a node counts edges down from the root, while height counts edges to its deepest leaf.',
      'Two nodes sharing the exact same parent are referred to as sibling nodes.',
    ],
  },
  {
    topic: 'trees',
    subtopic: 'Binary Tree',
    s: [
      'A binary tree is a tree in which every node has at most two children, named left and right.',
      'A full binary tree gives every node either zero or two children with none having exactly one.',
      'A complete binary tree fills every level from left to right except possibly the bottom level.',
    ],
  },
  {
    topic: 'searching',
    subtopic: 'Linear Search',
    s: [
      'Linear search inspects elements one by one from the start until the target is found or the end arrives.',
      'It requires no prior sorting and works on both arrays and linked lists.',
      'Its best-case time is constant at index zero, while average and worst-case times are linear.',
      'Linear search uses constant auxiliary space because it tracks only a loop index.',
    ],
  },
  {
    topic: 'searching',
    subtopic: 'Binary Search',
    s: [
      'Binary search finds a target inside a sorted collection by repeatedly halving the active search interval.',
      'It compares the target against the middle element and discards whichever half cannot hold the value.',
      'Halving the interval on every step gives binary search a logarithmic worst-case time complexity.',
      'If the input array is not sorted beforehand, binary search can miss values that actually exist.',
    ],
  },
  {
    topic: 'sorting',
    subtopic: 'Sorting',
    s: [
      'Sorting arranges a collection of elements into a defined order such as ascending or descending.',
      'Sorted data accelerates lookups, duplicate checks, median queries, and range reporting.',
      'A stable sort preserves the relative order of items that share equal sorting keys.',
    ],
  },
  {
    topic: 'sorting',
    subtopic: 'Bubble Sort',
    s: [
      'Bubble sort repeatedly compares adjacent elements and swaps any pair that stands out of order.',
      'After each complete pass, the largest remaining element settles into its final position at the end.',
      'Although easy to learn, bubble sort takes quadratic time in the average and worst cases.',
      'An early-exit flag allows an already sorted array to finish in linear best-case time.',
    ],
  },
  {
    topic: 'sorting',
    subtopic: 'Selection Sort',
    s: [
      'Selection sort repeatedly locates the smallest remaining item and swaps it into the next sorted slot.',
      'It performs at most n minus one swaps, which helps when write operations are unusually costly.',
      'Because it scans the unsorted suffix on every pass, selection sort always runs in quadratic time.',
    ],
  },
  {
    topic: 'sorting',
    subtopic: 'Insertion Sort',
    s: [
      'Insertion sort builds a sorted prefix one item at a time by shifting larger items rightward.',
      'It performs exceptionally well on tiny arrays and datasets that are already nearly sorted.',
      'Its worst-case complexity is quadratic, while its best-case complexity on sorted data is linear.',
      'Insertion sort is stable, in place, and needs only constant extra memory.',
    ],
  },
  {
    topic: 'complexity',
    subtopic: 'Time Complexity',
    s: [
      'Time complexity describes how an algorithm\'s step count grows relative to the size of its input.',
      'Analyzing growth rates lets engineers compare algorithms independently of specific hardware speeds.',
      'Big O notation expresses an upper bound describing how runtime scales for large inputs.',
    ],
  },
  {
    topic: 'complexity',
    subtopic: 'Space Complexity',
    s: [
      'Space complexity measures the total memory an algorithm needs as a function of input size.',
      'Auxiliary space counts only the extra temporary memory allocated beyond the input itself.',
      'Constant auxiliary space means memory usage stays flat even as input grows huge.',
    ],
  },
  {
    topic: 'complexity',
    subtopic: 'Constant and Linear Time',
    s: [
      'Constant time means an operation finishes in roughly the same steps regardless of input size.',
      'Linear time means work grows proportionally as more elements are added to the input.',
      'Reading an array element by index takes constant time, while scanning the entire array takes linear time.',
    ],
  },
  {
    topic: 'complexity',
    subtopic: 'Quadratic Time',
    s: [
      'Quadratic time typically appears when an algorithm compares every pair of items using nested loops.',
      'Doubling the input size roughly quadruples the execution steps of a quadratic algorithm.',
      'Simple sorts like bubble, selection, and insertion sort exhibit quadratic worst-case runtime.',
    ],
  },
  {
    topic: 'operations',
    subtopic: 'Compare and Swap',
    s: [
      'Comparing evaluates whether one key precedes, equals, or follows another under an ordering rule.',
      'Swapping exchanges the values stored in two variables or positions using a temporary slot.',
      'Comparison-based sorting algorithms organize data solely through repeated comparisons and swaps.',
    ],
  },
  {
    topic: 'operations',
    subtopic: 'Searching and Updating',
    s: [
      'Searching locates whether a target value exists inside a structure and returns its position or reference.',
      'Updating modifies the stored value of an existing element once its location has been identified.',
      'Fast lookups directly accelerate update operations across databases and application caches.',
    ],
  },
];
