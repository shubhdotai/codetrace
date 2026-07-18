import { mkdir, writeFile } from "node:fs/promises";

const problems = [];

function add(division, topic, title, code, answer, distractors, explanation, answerType) {
  const number = problems.length + 1;
  const type = answerType ?? (number % 4 === 0 ? "text" : "choice");
  const rawOptions = type === "choice" ? [answer, ...distractors] : [];
  const uniqueOptions = [...new Set(rawOptions)];
  const shift = number % Math.max(uniqueOptions.length, 1);
  const options = [...uniqueOptions.slice(shift), ...uniqueOptions.slice(0, shift)];
  const cleanCode = code.trim();
  const call = cleanCode.split("\n").at(-1)?.trim() ?? "";

  problems.push({
    id: `py-${String(number).padStart(3, "0")}`,
    division,
    topic,
    title,
    code: cleanCode,
    input: call,
    prompt: "What is printed by this code?",
    answerType: type,
    options,
    answer,
    explanation,
  });
}

// Division 1 — expressions, control flow, strings, and core syntax.
add(1, "Expressions", "Order of operations", `
def solve():
    value = 3 + 4 * 2
    print(value)

solve()
`, "11", ["14", "10", "Error"], "Multiplication happens before addition.");

add(1, "Numbers", "Two kinds of division", `
def solve():
    print(7 // 2, 7 / 2)

solve()
`, "3 3.5", ["3.5 3", "3 3", "4 3.5"], "// floors the result; / always returns a float.");

add(1, "Strings", "Slice the word", `
def solve():
    word = "python"
    print(word[1:4])

solve()
`, "yth", ["pyt", "ytho", "tho"], "A slice includes index 1 and stops before index 4.");

add(1, "Strings", "Negative index", `
def solve():
    word = "python"
    print(word[-1])

solve()
`, "n", ["p", "o", "Error"], "Index -1 selects the final character.");

add(1, "Booleans", "Boolean precedence", `
def solve():
    result = True or False and False
    print(result)

solve()
`, "True", ["False", "None", "Error"], "and is evaluated before or, so True wins the final or.");

add(1, "Comparisons", "Chained comparison", `
def solve():
    x = 5
    print(1 < x < 10)

solve()
`, "True", ["False", "1", "Error"], "Python evaluates this as 1 < x and x < 10.");

add(1, "Numbers", "Floor and remainder", `
def solve():
    print(-7 // 3, -7 % 3)

solve()
`, "-3 2", ["-2 -1", "-2 2", "-3 -1"], "Floor division rounds down; the remainder keeps the divisor's sign.");

add(1, "Strings", "Repeat, then slice", `
def solve():
    text = "ab" * 3
    print(text[1:5])

solve()
`, "baba", ["abab", "bab", "ababa"], "The repeated string is ababab; indices 1 through 4 form baba.");

add(1, "Control flow", "Choose a branch", `
def solve():
    score = 72
    if score >= 90:
        print("high")
    elif score >= 60:
        print("medium")
    else:
        print("low")

solve()
`, "medium", ["high", "low", "Nothing"], "72 misses the first condition and satisfies the elif.");

add(1, "Loops", "Sum a range", `
def solve():
    total = 0
    for number in range(1, 6):
        total += number
    print(total)

solve()
`, "15", ["10", "21", "6"], "range(1, 6) produces 1, 2, 3, 4, 5.");

add(1, "Loops", "Build a number", `
def solve():
    number = 0
    for digit in [3, 2, 1]:
        number = number * 10 + digit
    print(number)

solve()
`, "321", ["123", "6", "3210"], "Each loop shifts the current number left one decimal place.");

add(1, "Strings", "Formatted width", `
def solve():
    name = "Ada"
    points = 6
    print(f"{name}:{points:02d}")

solve()
`, "Ada:06", ["Ada:6", "Ada:02", "name:06"], "02d pads the integer to two digits with a leading zero.");

add(1, "Assignment", "Swap values", `
def solve():
    left, right = 2, 5
    left, right = right, left
    print(left, right)

solve()
`, "5 2", ["2 5", "5 5", "2 2"], "Tuple unpacking evaluates the right side before assigning both names.");

add(1, "Types", "Convert before adding", `
def solve():
    value = int("12") + int(3.9)
    print(value)

solve()
`, "15", ["15.9", "16", "123"], "int(3.9) truncates to 3, then 12 + 3 is 15.");

add(1, "Strings", "Count a piece", `
def solve():
    text = "banana"
    print(text.count("an"))

solve()
`, "2", ["1", "3", "4"], "The non-overlapping substring an appears twice.");

add(1, "Membership", "Inside or not", `
def solve():
    print("py" in "python", 4 not in [1, 2, 3])

solve()
`, "True True", ["True False", "False True", "False False"], "py is a substring, and 4 is absent from the list.");

add(1, "Booleans", "Short-circuit values", `
def solve():
    first = "" or "fallback"
    second = "python" and "ready"
    print(first, second)

solve()
`, "fallback ready", [" python", "fallback python", "False True"], "or returns the first truthy value; and returns its last truthy operand.");

add(1, "Output", "Custom separator", `
def solve():
    print("a", "b", "c", sep="-")

solve()
`, "a-b-c", ["a b c", "abc", "a, b, c"], "sep replaces the default space between printed arguments.");

add(1, "Loops", "Continue past odds", `
def solve():
    result = []
    for number in range(5):
        if number % 2:
            continue
        result.append(number)
    print(result)

solve()
`, "[0, 2, 4]", ["[1, 3]", "[2, 4]", "[0, 1, 2, 3, 4]"], "continue skips odd values, so only the evens are appended.");

add(1, "Control flow", "Nested decision", `
def solve():
    x = 8
    if x > 5:
        if x % 2 == 0:
            print("A")
        else:
            print("B")
    else:
        print("C")

solve()
`, "A", ["B", "C", "Nothing"], "8 is greater than 5 and even.");

// Division 2 — collections, functions, scope, and common built-ins.
add(2, "Lists", "Alias the same list", `
def solve():
    first = [1, 2]
    second = first
    second.append(3)
    print(first)

solve()
`, "[1, 2, 3]", ["[1, 2]", "[3]", "Error"], "Both names reference the same mutable list.");

add(2, "Lists", "Replace a slice", `
def solve():
    values = [1, 2, 3, 4]
    values[1:3] = [8, 9, 10]
    print(values)

solve()
`, "[1, 8, 9, 10, 4]", ["[1, 8, 9, 4]", "[8, 9, 10]", "[1, 10, 4]"], "Slice assignment can replace two items with three items.");

add(2, "Lists", "Append versus extend", `
def solve():
    values = [1]
    values.append([2, 3])
    values.extend([4, 5])
    print(values)

solve()
`, "[1, [2, 3], 4, 5]", ["[1, 2, 3, 4, 5]", "[1, [2, 3], [4, 5]]", "[1, 4, 5]"], "append adds one list object; extend adds each item separately.");

add(2, "Dictionaries", "Count with get", `
def solve():
    counts = {}
    for letter in "level":
        counts[letter] = counts.get(letter, 0) + 1
    print(counts["l"], counts["e"], counts["v"])

solve()
`, "2 2 1", ["1 1 1", "2 1 2", "1 2 2"], "l and e each occur twice; v occurs once.");

add(2, "Dictionaries", "Update a mapping", `
def solve():
    data = {"a": 1, "b": 2}
    data.update({"b": 7, "c": 3})
    print(data["a"] + data["b"] + data["c"])

solve()
`, "11", ["6", "13", "10"], "update replaces b with 7 and adds c with 3.");

add(2, "Sets", "Set arithmetic", `
def solve():
    left = {1, 2, 3}
    right = {3, 4}
    print(sorted(left ^ right))

solve()
`, "[1, 2, 4]", ["[3]", "[1, 2, 3, 4]", "[1, 2]"], "Symmetric difference keeps values found in exactly one set.");

add(2, "Unpacking", "Catch the middle", `
def solve():
    first, *middle, last = [1, 2, 3, 4, 5]
    print(first, middle, last)

solve()
`, "1 [2, 3, 4] 5", ["1 [2, 3] 4", "[1] [2, 3, 4] [5]", "1 2 5"], "Starred unpacking collects all middle values into a list.");

add(2, "Functions", "A persistent default", `
def collect(value, bucket=[]):
    bucket.append(value)
    return bucket

def solve():
    print(collect(1), collect(2))

solve()
`, "[1, 2] [1, 2]", ["[1] [2]", "[1] [1, 2]", "[1] [2, 1]"], "Both calls reuse one default list, and both print arguments reference it after the second mutation.");

add(2, "Scope", "Local shadows global", `
def change():
    value = 9
    return value

def solve():
    value = 4
    change()
    print(value)

solve()
`, "4", ["9", "None", "Error"], "change creates its own local value and does not alter solve's local name.");

add(2, "Functions", "Gather positional arguments", `
def total(*numbers):
    return sum(numbers) + len(numbers)

def solve():
    print(total(2, 4, 6))

solve()
`, "15", ["12", "9", "18"], "The numbers sum to 12, and there are 3 arguments.");

add(2, "Functions", "Gather keyword arguments", `
def describe(**details):
    return "-".join(str(details[key]) for key in sorted(details))

def solve():
    print(describe(z=3, a=1, m=2))

solve()
`, "1-2-3", ["3-1-2", "a-m-z", "3-2-1"], "The keys sort as a, m, z, then their values are joined.");

add(2, "Sorting", "Sort by a key", `
def solve():
    words = ["pear", "fig", "apple", "kiwi"]
    words.sort(key=lambda word: (len(word), word))
    print(words)

solve()
`, "['fig', 'kiwi', 'pear', 'apple']", ["['apple', 'fig', 'kiwi', 'pear']", "['fig', 'pear', 'kiwi', 'apple']", "['pear', 'fig', 'apple', 'kiwi']"], "Words sort by length first, then alphabetically for ties.");

add(2, "Iteration", "Enumerate positions", `
def solve():
    result = []
    for index, letter in enumerate("code", start=1):
        if index % 2 == 0:
            result.append(letter)
    print("".join(result))

solve()
`, "oe", ["cd", "od", "ce"], "Even one-based positions are o at 2 and e at 4.");

add(2, "Iteration", "Zip two lists", `
def solve():
    left = [1, 2, 3]
    right = [10, 20]
    print([a + b for a, b in zip(left, right)])

solve()
`, "[11, 22]", ["[11, 22, 3]", "[10, 40]", "[1, 2]"], "zip stops when the shorter input is exhausted.");

add(2, "Comprehensions", "Filter and square", `
def solve():
    values = [1, 2, 3, 4, 5]
    result = [value * value for value in values if value % 2]
    print(result)

solve()
`, "[1, 9, 25]", ["[4, 16]", "[1, 4, 9, 16, 25]", "[1, 3, 5]"], "Only odd values pass the filter, and each is squared.");

add(2, "Comprehensions", "Invert a mapping", `
def solve():
    data = {"a": 1, "b": 2, "c": 1}
    result = {value: key for key, value in data.items()}
    print(result[1], result[2])

solve()
`, "c b", ["a b", "c a", "a c"], "The later c entry overwrites the earlier key stored for value 1.");

add(2, "Lists", "A shallow outer copy", `
def solve():
    grid = [[0], [1]]
    copy = grid[:]
    copy[0].append(9)
    print(grid)

solve()
`, "[[0, 9], [1]]", ["[[0], [1]]", "[[0], [1, 9]]", "[[9], [1]]"], "The outer list is copied, but both lists still share the inner lists.");

add(2, "Recursion", "Small factorial", `
def factorial(number):
    if number <= 1:
        return 1
    return number * factorial(number - 1)

def solve():
    print(factorial(5))

solve()
`, "120", ["25", "60", "24"], "The recursive product is 5 × 4 × 3 × 2 × 1.");

add(2, "Exceptions", "Finally changes return", `
def choose():
    try:
        return "try"
    finally:
        return "finally"

def solve():
    print(choose())

solve()
`, "finally", ["try", "try finally", "Error"], "A return in finally replaces the pending return from try.");

add(2, "Booleans", "All and any", `
def solve():
    values = [0, 2, 4]
    print(all(values), any(values))

solve()
`, "False True", ["True True", "False False", "True False"], "0 is falsy so all fails, while the nonzero items make any true.");

// Division 3 — Python iteration and foundational algorithms.
add(3, "Slicing", "Reverse in steps", `
def solve():
    values = [0, 1, 2, 3, 4, 5, 6]
    print(values[5:0:-2])

solve()
`, "[5, 3, 1]", ["[5, 3]", "[6, 4, 2]", "[5, 3, 1, 0]"], "The slice walks backward from index 5 and stops before index 0.");

add(3, "Comprehensions", "Transpose a matrix", `
def solve():
    matrix = [[1, 2, 3], [4, 5, 6]]
    result = [[row[column] for row in matrix] for column in range(3)]
    print(result)

solve()
`, "[[1, 4], [2, 5], [3, 6]]", ["[[1, 2, 3], [4, 5, 6]]", "[[1, 3, 5], [2, 4, 6]]", "[[4, 1], [5, 2], [6, 3]]"], "Each new row takes one column from the original matrix.");

add(3, "Generators", "Consume one value", `
def numbers():
    for value in range(4):
        yield value * 2

def solve():
    stream = numbers()
    first = next(stream)
    print(first, list(stream))

solve()
`, "0 [2, 4, 6]", ["0 [0, 2, 4, 6]", "2 [4, 6]", "0 [1, 2, 3]"], "next consumes the first yielded value, so list receives only the remainder.");

add(3, "Functional", "Map then filter", `
def solve():
    values = [1, 2, 3, 4]
    doubled = map(lambda value: value * 2, values)
    result = list(filter(lambda value: value > 4, doubled))
    print(result)

solve()
`, "[6, 8]", ["[4, 6, 8]", "[3, 4]", "[2, 4, 6, 8]"], "The mapped values are 2, 4, 6, 8; only 6 and 8 exceed 4.");

add(3, "Sorting", "Stable sorting", `
def solve():
    items = [("a", 2), ("b", 1), ("c", 2), ("d", 1)]
    items.sort(key=lambda item: item[1])
    print("".join(item[0] for item in items))

solve()
`, "bdac", ["dbca", "abcd", "badc"], "Equal keys preserve their original order: b before d, then a before c.");

add(3, "Dictionaries", "Group by parity", `
def solve():
    groups = {0: [], 1: []}
    for value in [3, 1, 4, 2, 5]:
        groups[value % 2].append(value)
    print(groups[0], groups[1])

solve()
`, "[4, 2] [3, 1, 5]", ["[3, 1, 5] [4, 2]", "[2, 4] [1, 3, 5]", "[4, 2] [1, 3, 5]"], "Remainder 0 groups evens; remainder 1 groups odds in input order.");

add(3, "Recursion", "Fibonacci branch", `
def fib(number):
    if number < 2:
        return number
    return fib(number - 1) + fib(number - 2)

def solve():
    print(fib(6))

solve()
`, "8", ["5", "13", "6"], "The sequence 0, 1, 1, 2, 3, 5, 8 gives fib(6) = 8.");

add(3, "Search", "Binary search index", `
def find(values, target):
    low, high = 0, len(values) - 1
    while low <= high:
        middle = (low + high) // 2
        if values[middle] == target:
            return middle
        if values[middle] < target:
            low = middle + 1
        else:
            high = middle - 1
    return -1

def solve():
    print(find([2, 4, 7, 9, 12, 15], 9))

solve()
`, "3", ["2", "4", "-1"], "9 is found at zero-based index 3.");

add(3, "Two pointers", "Pair from both ends", `
def pair_sum(values, target):
    left, right = 0, len(values) - 1
    while left < right:
        total = values[left] + values[right]
        if total == target:
            return values[left], values[right]
        if total < target:
            left += 1
        else:
            right -= 1

def solve():
    print(pair_sum([1, 3, 4, 6, 8, 10], 14))

solve()
`, "(4, 10)", ["(6, 8)", "(3, 10)", "None"], "The pointers first reach 4 and 10; the function returns immediately.");

add(3, "Prefix sums", "Range total", `
def range_sum(values, left, right):
    prefix = [0]
    for value in values:
        prefix.append(prefix[-1] + value)
    return prefix[right + 1] - prefix[left]

def solve():
    print(range_sum([2, 5, 1, 4, 3], 1, 3))

solve()
`, "10", ["12", "7", "8"], "Indices 1 through 3 contain 5 + 1 + 4.");

add(3, "Stacks", "Balanced brackets", `
def balanced(text):
    stack = []
    pairs = {")": "(", "]": "["}
    for char in text:
        if char in "([":
            stack.append(char)
        elif not stack or stack.pop() != pairs[char]:
            return False
    return not stack

def solve():
    print(balanced("([()])"), balanced("([)]"))

solve()
`, "True False", ["True True", "False False", "False True"], "The first nesting closes in reverse order; the second does not.");

add(3, "Queues", "Process a queue", `
def solve():
    queue = [2, 4, 6]
    result = []
    while queue:
        value = queue.pop(0)
        result.append(value)
        if value < 4:
            queue.append(value + 1)
    print(result)

solve()
`, "[2, 4, 6, 3, 4]", ["[2, 3, 4, 4, 6]", "[2, 4, 6, 3]", "[2, 4, 6, 3, 4, 5]"], "2 adds 3, then 3 later adds 4; values 4 or greater add nothing.");

add(3, "Arrays", "Rotate right", `
def rotate(values, steps):
    steps %= len(values)
    return values[-steps:] + values[:-steps]

def solve():
    print(rotate([1, 2, 3, 4, 5], 7))

solve()
`, "[4, 5, 1, 2, 3]", ["[3, 4, 5, 1, 2]", "[2, 3, 4, 5, 1]", "[5, 1, 2, 3, 4]"], "Seven steps is equivalent to two steps for a five-item list.");

add(3, "Merging", "Merge sorted lists", `
def merge(left, right):
    result = []
    while left and right:
        source = left if left[0] < right[0] else right
        result.append(source.pop(0))
    return result + left + right

def solve():
    print(merge([1, 4, 7], [2, 3, 8]))

solve()
`, "[1, 2, 3, 4, 7, 8]", ["[1, 4, 7, 2, 3, 8]", "[2, 3, 8, 1, 4, 7]", "[1, 2, 4, 3, 7, 8]"], "The smaller front item is repeatedly removed into the result.");

add(3, "Math", "Euclid's algorithm", `
def gcd(left, right):
    while right:
        left, right = right, left % right
    return left

def solve():
    print(gcd(84, 30))

solve()
`, "6", ["3", "12", "14"], "Repeated remainders reduce the pair to 6 and 0.");

add(3, "Strings", "Anagram check", `
def signature(word):
    counts = {}
    for char in word:
        counts[char] = counts.get(char, 0) + 1
    return counts

def solve():
    print(signature("silent") == signature("listen"))

solve()
`, "True", ["False", "None", "Error"], "Both words contain exactly the same character counts.");

add(3, "Strings", "Expand a palindrome", `
def expand(text, left, right):
    while left >= 0 and right < len(text) and text[left] == text[right]:
        left -= 1
        right += 1
    return text[left + 1:right]

def solve():
    print(expand("racecar!", 3, 3))

solve()
`, "racecar", ["aceca", "racecar!", "cec"], "Expanding around the middle c matches outward until ! breaks the match.");

add(3, "Matrices", "Walk a spiral edge", `
def solve():
    matrix = [[1, 2, 3], [4, 5, 6], [7, 8, 9]]
    result = matrix[0] + [row[-1] for row in matrix[1:]]
    result += matrix[-1][-2::-1]
    result += [row[0] for row in matrix[-2:0:-1]]
    print(result)

solve()
`, "[1, 2, 3, 6, 9, 8, 7, 4]", ["[1, 2, 3, 6, 9, 8, 7, 4, 5]", "[1, 4, 7, 8, 9, 6, 3, 2]", "[1, 2, 3, 4, 6, 7, 8, 9]"], "The code collects the top, right, bottom reversed, and left reversed edges.");

add(3, "Partitioning", "One quicksort partition", `
def partition(values):
    pivot = values[-1]
    smaller = [value for value in values[:-1] if value <= pivot]
    larger = [value for value in values[:-1] if value > pivot]
    return smaller + [pivot] + larger

def solve():
    print(partition([5, 2, 7, 3, 4]))

solve()
`, "[2, 3, 4, 5, 7]", ["[5, 2, 3, 4, 7]", "[2, 3, 5, 7, 4]", "[4, 2, 3, 5, 7]"], "Values at most 4 go left, 4 is the pivot, and larger values go right.");

add(3, "Decorators", "Wrap a result", `
def double_result(function):
    def wrapped(value):
        return function(value) * 2
    return wrapped

@double_result
def add_one(value):
    return value + 1

def solve():
    print(add_one(4))

solve()
`, "10", ["8", "9", "5"], "add_one returns 5, then the wrapper doubles it.");

// Division 4 — graphs, dynamic programming, object behavior, and deeper Python.
add(4, "Closures", "Late-bound loop variable", `
def make_functions():
    functions = []
    for value in range(3):
        functions.append(lambda: value)
    return functions

def solve():
    print([function() for function in make_functions()])

solve()
`, "[2, 2, 2]", ["[0, 1, 2]", "[0, 0, 0]", "[3, 3, 3]"], "Each lambda looks up the same value after the loop has ended at 2.");

add(4, "Closures", "Change nonlocal state", `
def counter(start):
    value = start
    def step(amount=1):
        nonlocal value
        value += amount
        return value
    return step

def solve():
    next_value = counter(5)
    print(next_value(), next_value(3), next_value())

solve()
`, "6 9 10", ["6 8 6", "5 8 9", "6 9 6"], "The closure preserves and updates value across calls.");

add(4, "Generators", "Send into a generator", `
def accumulator():
    total = 0
    while True:
        value = yield total
        total += value

def solve():
    stream = accumulator()
    print(next(stream), stream.send(4), stream.send(3))

solve()
`, "0 4 7", ["0 0 4", "4 7 10", "0 4 3"], "next primes the generator; each send adds its value before the next yield.");

add(4, "Recursion", "Memoized paths", `
def paths(row, column, memo={}):
    if row == 0 or column == 0:
        return 1
    key = (row, column)
    if key not in memo:
        memo[key] = paths(row - 1, column) + paths(row, column - 1)
    return memo[key]

def solve():
    print(paths(3, 3))

solve()
`, "20", ["9", "16", "6"], "A 3 by 3 move grid has C(6, 3) = 20 right/down paths.");

add(4, "Sorting", "Recursive merge sort", `
def merge_sort(values):
    if len(values) < 2:
        return values
    middle = len(values) // 2
    left = merge_sort(values[:middle])
    right = merge_sort(values[middle:])
    result = []
    while left and right:
        result.append((left if left[0] < right[0] else right).pop(0))
    return result + left + right

def solve():
    print(merge_sort([6, 1, 5, 2, 4, 3]))

solve()
`, "[1, 2, 3, 4, 5, 6]", ["[1, 5, 6, 2, 3, 4]", "[6, 5, 4, 3, 2, 1]", "[1, 2, 4, 3, 5, 6]"], "Each half is recursively sorted, then merged by its smallest front value.");

add(4, "Graphs", "Breadth-first order", `
def bfs(graph, start):
    queue = [start]
    seen = {start}
    order = []
    while queue:
        node = queue.pop(0)
        order.append(node)
        for neighbor in graph[node]:
            if neighbor not in seen:
                seen.add(neighbor)
                queue.append(neighbor)
    return order

def solve():
    graph = {"A": ["B", "C"], "B": ["D"], "C": ["D", "E"], "D": [], "E": []}
    print(bfs(graph, "A"))

solve()
`, "['A', 'B', 'C', 'D', 'E']", ["['A', 'B', 'D', 'C', 'E']", "['A', 'C', 'E', 'D', 'B']", "['A', 'B', 'C', 'D', 'D', 'E']"], "BFS visits nodes level by level and marks them when enqueued.");

add(4, "Graphs", "Depth-first order", `
def dfs(graph, node, seen, order):
    seen.add(node)
    order.append(node)
    for neighbor in graph[node]:
        if neighbor not in seen:
            dfs(graph, neighbor, seen, order)

def solve():
    graph = {"A": ["B", "C"], "B": ["D"], "C": ["E"], "D": ["C"], "E": []}
    order = []
    dfs(graph, "A", set(), order)
    print(order)

solve()
`, "['A', 'B', 'D', 'C', 'E']", ["['A', 'B', 'C', 'D', 'E']", "['A', 'C', 'E', 'B', 'D']", "['A', 'B', 'D', 'E', 'C']"], "DFS follows A→B→D→C→E before returning.");

add(4, "Graphs", "Topological ordering", `
def topo(graph):
    indegree = {node: 0 for node in graph}
    for neighbors in graph.values():
        for neighbor in neighbors:
            indegree[neighbor] += 1
    queue = sorted(node for node in graph if indegree[node] == 0)
    order = []
    while queue:
        node = queue.pop(0)
        order.append(node)
        for neighbor in graph[node]:
            indegree[neighbor] -= 1
            if indegree[neighbor] == 0:
                queue.append(neighbor)
                queue.sort()
    return order

def solve():
    print(topo({"A": ["C"], "B": ["C", "D"], "C": ["D"], "D": []}))

solve()
`, "['A', 'B', 'C', 'D']", ["['B', 'A', 'C', 'D']", "['A', 'C', 'B', 'D']", "['D', 'C', 'A', 'B']"], "A and B start free; sorting chooses A, then B, then C, then D.");

add(4, "Linked lists", "Reverse links", `
def reverse(values, links):
    previous = -1
    current = 0
    while current != -1:
        following = links[current]
        links[current] = previous
        previous = current
        current = following
    result = []
    while previous != -1:
        result.append(values[previous])
        previous = links[previous]
    return result

def solve():
    print(reverse([10, 20, 30, 40], [1, 2, 3, -1]))

solve()
`, "[40, 30, 20, 10]", ["[10, 20, 30, 40]", "[40, 20, 30, 10]", "[30, 20, 10]"], "Each next link is redirected to the previous node.");

add(4, "Trees", "In-order traversal", `
def inorder(tree):
    if tree is None:
        return []
    value, left, right = tree
    return inorder(left) + [value] + inorder(right)

def solve():
    tree = (4, (2, (1, None, None), (3, None, None)), (6, (5, None, None), None))
    print(inorder(tree))

solve()
`, "[1, 2, 3, 4, 5, 6]", ["[4, 2, 1, 3, 6, 5]", "[1, 3, 2, 5, 6, 4]", "[1, 2, 3, 5, 6, 4]"], "In-order visits left subtree, node, then right subtree.");

add(4, "Dynamic programming", "Fewest coins", `
def fewest_coins(coins, target):
    best = [0] + [target + 1] * target
    for amount in range(1, target + 1):
        for coin in coins:
            if coin <= amount:
                best[amount] = min(best[amount], best[amount - coin] + 1)
    return best[target]

def solve():
    print(fewest_coins([1, 3, 4], 6))

solve()
`, "2", ["3", "6", "1"], "Two coins of value 3 beat 4+1+1.");

add(4, "Dynamic programming", "Longest common subsequence", `
def lcs(left, right):
    table = [[0] * (len(right) + 1) for _ in range(len(left) + 1)]
    for i, a in enumerate(left, 1):
        for j, b in enumerate(right, 1):
            if a == b:
                table[i][j] = table[i - 1][j - 1] + 1
            else:
                table[i][j] = max(table[i - 1][j], table[i][j - 1])
    return table[-1][-1]

def solve():
    print(lcs("stone", "longest"))

solve()
`, "3", ["2", "4", "5"], "One longest common subsequence has length 3, such as one or ste.");

add(4, "Dynamic programming", "Zero-one knapsack", `
def knapsack(weights, values, capacity):
    best = [0] * (capacity + 1)
    for weight, value in zip(weights, values):
        for space in range(capacity, weight - 1, -1):
            best[space] = max(best[space], best[space - weight] + value)
    return best[capacity]

def solve():
    print(knapsack([2, 3, 4], [4, 5, 7], 5))

solve()
`, "9", ["7", "11", "12"], "Taking weights 2 and 3 fills capacity 5 for value 9.");

add(4, "Graphs", "Shortest weighted path", `
def shortest(graph, start):
    distance = {node: float("inf") for node in graph}
    distance[start] = 0
    unseen = set(graph)
    while unseen:
        node = min(unseen, key=lambda item: distance[item])
        unseen.remove(node)
        for neighbor, cost in graph[node]:
            distance[neighbor] = min(distance[neighbor], distance[node] + cost)
    return distance

def solve():
    graph = {"A": [("B", 4), ("C", 1)], "B": [("D", 1)], "C": [("B", 2), ("D", 5)], "D": []}
    print(shortest(graph, "A")["D"])

solve()
`, "4", ["5", "6", "3"], "The cheapest route is A→C→B→D with cost 1+2+1.");

add(4, "Disjoint sets", "Union and find", `
def solve():
    parent = list(range(6))

    def find(node):
        while node != parent[node]:
            parent[node] = parent[parent[node]]
            node = parent[node]
        return node

    def union(left, right):
        parent[find(right)] = find(left)

    union(0, 1)
    union(2, 3)
    union(1, 2)
    print(find(0) == find(3), find(4) == find(5))

solve()
`, "True False", ["True True", "False False", "False True"], "0–3 become one component; 4 and 5 remain separate.");

add(4, "Iterators", "Custom iteration protocol", `
def solve():
    class Countdown:
        def __init__(self, start):
            self.value = start
        def __iter__(self):
            return self
        def __next__(self):
            if self.value == 0:
                raise StopIteration
            current = self.value
            self.value -= 1
            return current

    print(list(Countdown(3)))

solve()
`, "[3, 2, 1]", ["[3, 2, 1, 0]", "[1, 2, 3]", "[2, 1, 0]"], "Iteration yields the current positive value, then decrements it.");

add(4, "Data model", "Truth from length", `
def solve():
    class Box:
        def __init__(self, items):
            self.items = items
        def __len__(self):
            return len(self.items)

    print(bool(Box([])), bool(Box([0])))

solve()
`, "False True", ["True True", "False False", "True False"], "Without __bool__, Python uses __len__: zero is false and one is true.");

add(4, "Descriptors", "Control attribute access", `
def solve():
    class Positive:
        def __get__(self, instance, owner):
            return instance._value
        def __set__(self, instance, value):
            instance._value = max(0, value)

    class Score:
        value = Positive()
        def __init__(self, value):
            self.value = value

    score = Score(-4)
    print(score.value)

solve()
`, "0", ["-4", "None", "Error"], "The descriptor's setter clamps the assigned value to zero.");

add(4, "Inheritance", "Method resolution order", `
def solve():
    class A:
        def name(self):
            return "A"
    class B(A):
        def name(self):
            return "B" + super().name()
    class C(A):
        def name(self):
            return "C" + super().name()
    class D(B, C):
        pass

    print(D().name())

solve()
`, "BCA", ["BA", "BACA", "CBA"], "D's MRO is D, B, C, A, so the super chain produces BCA.");

add(4, "Context managers", "Always exit", `
def solve():
    events = []
    class Session:
        def __enter__(self):
            events.append("open")
            return 3
        def __exit__(self, kind, value, trace):
            events.append("close")

    with Session() as number:
        events.append(number * 2)
    print(events)

solve()
`, "['open', 6, 'close']", ["['open', 3, 'close']", "[6, 'close']", "['open', 'close', 6]"], "__enter__ runs first, the body appends 6, and __exit__ runs last.");

// Division 5 — advanced Python behavior and classic algorithm implementations.
add(5, "Decorators", "Stack decorator order", `
def tag(label):
    def decorate(function):
        def wrapped():
            return label + function() + label
        return wrapped
    return decorate

@tag("A")
@tag("B")
def word():
    return "X"

def solve():
    print(word())

solve()
`, "ABXBA", ["BAXAB", "AXB", "ABXAB"], "The B wrapper is applied first, then the A wrapper surrounds it.");

add(5, "Generators", "Delegate with yield from", `
def inner():
    yield 2
    yield 3
    return 7

def outer():
    result = yield from inner()
    yield result

def solve():
    print(list(outer()))

solve()
`, "[2, 3, 7]", ["[2, 3]", "[7, 2, 3]", "[2, 3, None]"], "yield from forwards 2 and 3, then captures inner's return value 7.");

add(5, "Closures", "Freeze loop values", `
def make_functions():
    return [lambda value=value: value * value for value in range(4)]

def solve():
    print([function() for function in make_functions()])

solve()
`, "[0, 1, 4, 9]", ["[9, 9, 9, 9]", "[0, 1, 2, 3]", "[1, 4, 9, 16]"], "Each default argument captures that iteration's value immediately.");

add(5, "Mutation", "Nested mutable default", `
def store(value, data={"items": []}):
    data["items"].append(value)
    return len(data["items"])

def solve():
    print(store("a"), store("b"), store("c", {"items": []}), store("d"))

solve()
`, "1 2 1 3", ["1 1 1 1", "1 2 1 2", "1 2 3 4"], "The explicit third dictionary is separate; the default resumes with two items.");

add(5, "Copying", "Selective deep copy", `
def clone(value):
    if isinstance(value, list):
        return [clone(item) for item in value]
    return value

def solve():
    original = [[1], [2, [3]]]
    copied = clone(original)
    copied[1][1].append(4)
    print(original, copied)

solve()
`, "[[1], [2, [3]]] [[1], [2, [3, 4]]]", ["[[1], [2, [3, 4]]] [[1], [2, [3, 4]]]", "[[1], [2, [3]]] [[1], [2, [4]]]", "[[1], [2, [3, 4]]] [[1], [2, [3]]]"], "The recursive clone creates a new list at every nesting level.");

add(5, "Functions", "Positional-only and keyword-only", `
def combine(left, /, middle=2, *, right=3):
    return left * 100 + middle * 10 + right

def solve():
    print(combine(1, right=7))

solve()
`, "127", ["123", "172", "17"], "left is 1, middle keeps 2, and the keyword-only right becomes 7.");

add(5, "Backtracking", "Permutation order", `
def permutations(items):
    if not items:
        return [[]]
    result = []
    for index, item in enumerate(items):
        rest = items[:index] + items[index + 1:]
        for tail in permutations(rest):
            result.append([item] + tail)
    return result

def solve():
    print(["".join(item) for item in permutations(list("abc"))][3])

solve()
`, "bca", ["bac", "cab", "cba"], "The generated order is abc, acb, bac, bca, cab, cba.");

add(5, "Backtracking", "Count four queens", `
def queens(row, columns, diagonals, reverse_diagonals):
    if row == 4:
        return 1
    total = 0
    for column in range(4):
        if column in columns or row - column in diagonals or row + column in reverse_diagonals:
            continue
        total += queens(row + 1, columns | {column}, diagonals | {row - column}, reverse_diagonals | {row + column})
    return total

def solve():
    print(queens(0, set(), set(), set()))

solve()
`, "2", ["1", "4", "8"], "A four-by-four board has exactly two valid queen placements.");

add(5, "Tries", "Count prefix matches", `
def build(words):
    root = {}
    for word in words:
        node = root
        for char in word:
            node = node.setdefault(char, {})
        node["#"] = True
    return root

def count_prefix(root, prefix):
    node = root
    for char in prefix:
        node = node.get(char, {})
    def count(node):
        return (1 if "#" in node else 0) + sum(count(child) for key, child in node.items() if key != "#")
    return count(node)

def solve():
    print(count_prefix(build(["car", "card", "care", "cat", "dog"]), "car"))

solve()
`, "3", ["2", "4", "1"], "car, card, and care share the prefix car.");

add(5, "String algorithms", "KMP prefix table", `
def prefix_table(pattern):
    table = [0] * len(pattern)
    length = 0
    index = 1
    while index < len(pattern):
        if pattern[index] == pattern[length]:
            length += 1
            table[index] = length
            index += 1
        elif length:
            length = table[length - 1]
        else:
            index += 1
    return table

def solve():
    print(prefix_table("ababaca"))

solve()
`, "[0, 0, 1, 2, 3, 0, 1]", ["[0, 0, 1, 2, 3, 4, 5]", "[0, 1, 2, 3, 0, 1, 0]", "[0, 0, 1, 2, 0, 1, 2]"], "Each entry stores the longest proper prefix that is also a suffix.");

add(5, "Heaps", "Build a min-heap", `
def push(heap, value):
    heap.append(value)
    index = len(heap) - 1
    while index:
        parent = (index - 1) // 2
        if heap[parent] <= heap[index]:
            break
        heap[parent], heap[index] = heap[index], heap[parent]
        index = parent

def solve():
    heap = []
    for value in [7, 3, 5, 1, 4]:
        push(heap, value)
    print(heap)

solve()
`, "[1, 3, 5, 7, 4]", ["[1, 3, 4, 5, 7]", "[1, 4, 3, 7, 5]", "[7, 3, 5, 1, 4]"], "Each insertion bubbles upward only until the min-heap property holds.");

add(5, "Range queries", "Segment tree query", `
def build(values):
    size = len(values)
    tree = [0] * size + values
    for index in range(size - 1, 0, -1):
        tree[index] = tree[index * 2] + tree[index * 2 + 1]
    return tree

def query(tree, left, right):
    size = len(tree) // 2
    left += size
    right += size
    total = 0
    while left < right:
        if left % 2:
            total += tree[left]
            left += 1
        if right % 2:
            right -= 1
            total += tree[right]
        left //= 2
        right //= 2
    return total

def solve():
    print(query(build([2, 1, 5, 3, 4, 6]), 1, 5))

solve()
`, "13", ["15", "19", "9"], "The half-open range [1, 5) sums 1 + 5 + 3 + 4.");

add(5, "Range queries", "Fenwick prefix sum", `
def add(tree, index, value):
    index += 1
    while index < len(tree):
        tree[index] += value
        index += index & -index

def prefix(tree, index):
    total = 0
    while index > 0:
        total += tree[index]
        index -= index & -index
    return total

def solve():
    values = [3, 2, 5, 1, 4]
    tree = [0] * (len(values) + 1)
    for index, value in enumerate(values):
        add(tree, index, value)
    print(prefix(tree, 4) - prefix(tree, 1))

solve()
`, "8", ["11", "12", "6"], "The difference selects original indices 1 through 3: 2 + 5 + 1.");

add(5, "Graphs", "All-pairs shortest paths", `
def solve():
    infinity = 99
    distance = [[0, 3, infinity], [2, 0, 4], [infinity, 1, 0]]
    for middle in range(3):
        for start in range(3):
            for end in range(3):
                distance[start][end] = min(distance[start][end], distance[start][middle] + distance[middle][end])
    print(distance[2][0], distance[0][2])

solve()
`, "3 7", ["99 99", "3 4", "2 7"], "2→1→0 costs 3, while 0→1→2 costs 7.");

add(5, "Dynamic programming", "Edit distance", `
def edit_distance(left, right):
    previous = list(range(len(right) + 1))
    for i, a in enumerate(left, 1):
        current = [i]
        for j, b in enumerate(right, 1):
            current.append(min(current[-1] + 1, previous[j] + 1, previous[j - 1] + (a != b)))
        previous = current
    return previous[-1]

def solve():
    print(edit_distance("kitten", "sitting"))

solve()
`, "3", ["2", "4", "5"], "Replace k, replace e, and insert g: three edits.");

add(5, "Dynamic programming", "Longest increasing subsequence", `
def lis(values):
    best = [1] * len(values)
    for right in range(len(values)):
        for left in range(right):
            if values[left] < values[right]:
                best[right] = max(best[right], best[left] + 1)
    return max(best)

def solve():
    print(lis([10, 9, 2, 5, 3, 7, 101, 18]))

solve()
`, "4", ["3", "5", "6"], "A longest increasing subsequence is 2, 3, 7, 18.");

add(5, "Bitmasks", "Filter subsets", `
def subsets(values):
    result = []
    for mask in range(1 << len(values)):
        chosen = [values[index] for index in range(len(values)) if mask & (1 << index)]
        if sum(chosen) == 5:
            result.append(chosen)
    return result

def solve():
    print(subsets([1, 2, 3, 4]))

solve()
`, "[[2, 3], [1, 4]]", ["[[1, 4], [2, 3]]", "[[1, 2, 3], [1, 4]]", "[[2, 3]]"], "Mask order reaches the pair 2+3 before the pair 1+4.");

add(5, "Recursion", "Expression choices", `
def ways(values, index, total, target):
    if index == len(values):
        return int(total == target)
    return ways(values, index + 1, total + values[index], target) + ways(values, index + 1, total - values[index], target)

def solve():
    print(ways([1, 1, 1, 1, 1], 0, 0, 3))

solve()
`, "5", ["3", "4", "10"], "Exactly five sign assignments produce a total of 3.");

add(5, "Caches", "Evict least recently used", `
def solve():
    cache = {}
    order = []

    def use(key, value=None):
        if key in order:
            order.remove(key)
        elif len(order) == 3:
            removed = order.pop(0)
            del cache[removed]
        order.append(key)
        if value is not None:
            cache[key] = value
        return cache.get(key)

    use("a", 1)
    use("b", 2)
    use("c", 3)
    use("a")
    use("d", 4)
    print(order, sorted(cache))

solve()
`, "['c', 'a', 'd'] ['a', 'c', 'd']", ["['a', 'c', 'd'] ['a', 'c', 'd']", "['b', 'c', 'd'] ['b', 'c', 'd']", "['c', 'a', 'd'] ['a', 'b', 'c', 'd']"], "Using a refreshes it, so b is the least recently used key and is evicted.");

add(5, "Graphs", "Detect a directed cycle", `
def has_cycle(graph):
    state = {node: 0 for node in graph}
    def visit(node):
        if state[node] == 1:
            return True
        if state[node] == 2:
            return False
        state[node] = 1
        if any(visit(neighbor) for neighbor in graph[node]):
            return True
        state[node] = 2
        return False
    return any(visit(node) for node in graph)

def solve():
    graph = {"A": ["B"], "B": ["C"], "C": ["A"], "D": []}
    print(has_cycle(graph))

solve()
`, "True", ["False", "None", "Error"], "The active recursion path A→B→C reaches active A again.");

if (problems.length !== 100) {
  throw new Error(`Expected 100 problems, found ${problems.length}`);
}

await mkdir(new URL("../data/", import.meta.url), { recursive: true });
await writeFile(
  new URL("../data/problems.json", import.meta.url),
  `${JSON.stringify(problems, null, 2)}\n`,
);

console.log(`Generated ${problems.length} Python problems.`);
