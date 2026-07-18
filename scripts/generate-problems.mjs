import { writeFile } from "node:fs/promises";

const languages = ["python", "javascript", "cpp"];
const prefixes = { python: "py", javascript: "js", cpp: "cpp" };
const problems = [];

const out = (language, code) => code[language].trim();
const text = (values) => values.join(" ");

function choices(answer, seed) {
  const values = [answer];
  if (/^-?\d+$/.test(answer)) {
    const number = Number(answer);
    values.push(String(number + 1), String(number - 1), String(number + 2), String(number * 2));
  } else if (answer.includes(" ")) {
    values.push(answer.split(" ").reverse().join(" "), "Error", "0", "None");
  } else {
    values.push(answer === "yes" ? "no" : "Error", "0", "None", "undefined");
  }
  const unique = [...new Set(values)].slice(0, 4);
  while (unique.length < 4) unique.push(`Option ${unique.length + 1}`);
  const shift = seed % 4;
  return [...unique.slice(shift), ...unique.slice(0, shift)];
}

function add(language, recipe, variant, number, level) {
  const built = recipe.build(variant);
  const answerType = number % 4 === 0 ? "text" : "choice";
  problems.push({
    id: `${prefixes[language]}-${String(number).padStart(3, "0")}`,
    language,
    division: recipe.division,
    level,
    title: recipe.title,
    tags: recipe.tags,
    code: recipe.code(language, built),
    prompt: "What is printed by this code?",
    answerType,
    options: answerType === "choice" ? choices(String(built.answer), number) : [],
    answer: String(built.answer),
    explanation: built.explanation ?? recipe.explanation,
  });
}

const recipes = [
  {
    division: 1,
    title: "Operator precedence",
    tags: ["syntax", "arithmetic"],
    explanation: "Multiplication is evaluated before addition.",
    build(v) {
      const a = 2 + v, b = 3 + (v % 3), c = 2 + (v % 2);
      return { a, b, c, answer: a + b * c };
    },
    code(language, d) {
      return out(language, {
        python: `def solve():\n    value = ${d.a} + ${d.b} * ${d.c}\n    print(value)\n\nsolve()`,
        javascript: `function solve() {\n  const value = ${d.a} + ${d.b} * ${d.c};\n  console.log(value);\n}\n\nsolve();`,
        cpp: `void solve() {\n  int value = ${d.a} + ${d.b} * ${d.c};\n  cout << value;\n}\n\nsolve();`,
      });
    },
  },
  {
    division: 1,
    title: "Choose a branch",
    tags: ["syntax", "condition"],
    build(v) {
      const value = 31 + v * 8;
      const answer = value >= 75 ? "high" : value >= 45 ? "mid" : "low";
      return { value, answer, explanation: "Only the first matching branch runs." };
    },
    code(language, d) {
      return out(language, {
        python: `def solve():\n    value = ${d.value}\n    if value >= 75:\n        print("high")\n    elif value >= 45:\n        print("mid")\n    else:\n        print("low")\n\nsolve()`,
        javascript: `function solve() {\n  const value = ${d.value};\n  if (value >= 75) console.log("high");\n  else if (value >= 45) console.log("mid");\n  else console.log("low");\n}\n\nsolve();`,
        cpp: `void solve() {\n  int value = ${d.value};\n  if (value >= 75) cout << "high";\n  else if (value >= 45) cout << "mid";\n  else cout << "low";\n}\n\nsolve();`,
      });
    },
  },
  {
    division: 1,
    title: "Filtered loop sum",
    tags: ["loop", "arithmetic"],
    build(v) {
      const limit = 6 + v, divisor = 2 + (v % 3);
      let answer = 0;
      for (let i = 1; i <= limit; i++) if (i % divisor === 0) answer += i;
      return { limit, divisor, answer, explanation: `Only multiples of ${divisor} are added.` };
    },
    code(language, d) {
      return out(language, {
        python: `def solve():\n    total = 0\n    for value in range(1, ${d.limit + 1}):\n        if value % ${d.divisor} == 0:\n            total += value\n    print(total)\n\nsolve()`,
        javascript: `function solve() {\n  let total = 0;\n  for (let value = 1; value <= ${d.limit}; value++)\n    if (value % ${d.divisor} === 0) total += value;\n  console.log(total);\n}\n\nsolve();`,
        cpp: `void solve() {\n  int total = 0;\n  for (int value = 1; value <= ${d.limit}; value++)\n    if (value % ${d.divisor} == 0) total += value;\n  cout << total;\n}\n\nsolve();`,
      });
    },
  },
  {
    division: 1,
    title: "Character position",
    tags: ["string", "indexing"],
    build(v) {
      const words = ["planet", "coding", "binary", "syntax", "method", "vector", "search", "object"];
      const word = words[v], index = (v * 2 + 1) % word.length;
      return { word, index, answer: word[index], explanation: `Index ${index} selects that character.` };
    },
    code(language, d) {
      return out(language, {
        python: `def solve():\n    word = "${d.word}"\n    print(word[${d.index}])\n\nsolve()`,
        javascript: `function solve() {\n  const word = "${d.word}";\n  console.log(word[${d.index}]);\n}\n\nsolve();`,
        cpp: `void solve() {\n  string word = "${d.word}";\n  cout << word[${d.index}];\n}\n\nsolve();`,
      });
    },
  },
  {
    division: 1,
    title: "Count nested pairs",
    tags: ["loop", "complexity"],
    build(v) {
      const size = 3 + (v % 5);
      return { size, answer: (size * (size - 1)) / 2, explanation: "The inner loop counts every pair where left is smaller than right." };
    },
    code(language, d) {
      return out(language, {
        python: `def solve():\n    count = 0\n    for left in range(${d.size}):\n        for right in range(left + 1, ${d.size}):\n            count += 1\n    print(count)\n\nsolve()`,
        javascript: `function solve() {\n  let count = 0;\n  for (let left = 0; left < ${d.size}; left++)\n    for (let right = left + 1; right < ${d.size}; right++) count++;\n  console.log(count);\n}\n\nsolve();`,
        cpp: `void solve() {\n  int count = 0;\n  for (int left = 0; left < ${d.size}; left++)\n    for (int right = left + 1; right < ${d.size}; right++) count++;\n  cout << count;\n}\n\nsolve();`,
      });
    },
  },
  {
    division: 2,
    title: "Transform an array",
    tags: ["array", "iteration"],
    build(v) {
      const values = Array.from({ length: 6 }, (_, i) => v + i + 1);
      const answer = values.filter((x) => x % 2 === 0).reduce((sum, x) => sum + x * x, 0);
      return { values, answer, explanation: "Only even values are squared and added." };
    },
    code(language, d) {
      const values = d.values.join(", ");
      return out(language, {
        python: `def solve():\n    values = [${values}]\n    total = sum(x * x for x in values if x % 2 == 0)\n    print(total)\n\nsolve()`,
        javascript: `function solve() {\n  const values = [${values}];\n  const total = values.filter(x => x % 2 === 0).reduce((sum, x) => sum + x * x, 0);\n  console.log(total);\n}\n\nsolve();`,
        cpp: `void solve() {\n  vector<int> values = {${values}};\n  int total = 0;\n  for (int x : values) if (x % 2 == 0) total += x * x;\n  cout << total;\n}\n\nsolve();`,
      });
    },
  },
  {
    division: 2,
    title: "Frequency table",
    tags: ["hash", "string"],
    build(v) {
      const words = ["banana", "success", "minimum", "abracadabra", "committee", "mississippi", "programming", "assessment"];
      const word = words[v], target = word[(v + 2) % word.length];
      const answer = [...word].filter((char) => char === target).length;
      return { word, target, answer, explanation: `The hash table counts occurrences of '${target}'.` };
    },
    code(language, d) {
      return out(language, {
        python: `def solve():\n    counts = {}\n    for char in "${d.word}":\n        counts[char] = counts.get(char, 0) + 1\n    print(counts["${d.target}"])\n\nsolve()`,
        javascript: `function solve() {\n  const counts = new Map();\n  for (const char of "${d.word}") counts.set(char, (counts.get(char) || 0) + 1);\n  console.log(counts.get("${d.target}"));\n}\n\nsolve();`,
        cpp: `void solve() {\n  unordered_map<char, int> counts;\n  for (char c : string("${d.word}")) counts[c]++;\n  cout << counts['${d.target}'];\n}\n\nsolve();`,
      });
    },
  },
  {
    division: 2,
    title: "Stack operations",
    tags: ["stack", "data-structure"],
    build(v) {
      const a = v + 2, b = v + 5, c = v * 2 + 3;
      return { a, b, c, answer: c + 2, explanation: "After one pop and one push, the new value is on top and the stack has size two." };
    },
    code(language, d) {
      return out(language, {
        python: `def solve():\n    stack = []\n    stack.append(${d.a})\n    stack.append(${d.b})\n    stack.pop()\n    stack.append(${d.c})\n    print(stack[-1] + len(stack))\n\nsolve()`,
        javascript: `function solve() {\n  const stack = [];\n  stack.push(${d.a}); stack.push(${d.b});\n  stack.pop(); stack.push(${d.c});\n  console.log(stack[stack.length - 1] + stack.length);\n}\n\nsolve();`,
        cpp: `void solve() {\n  stack<int> values;\n  values.push(${d.a}); values.push(${d.b});\n  values.pop(); values.push(${d.c});\n  cout << values.top() + values.size();\n}\n\nsolve();`,
      });
    },
  },
  {
    division: 2,
    title: "Queue processing",
    tags: ["queue", "data-structure"],
    build(v) {
      const values = [v + 1, v + 3, v + 5];
      return { values, answer: values[0] + values[1] + values[2], explanation: "A queue removes values in first-in, first-out order." };
    },
    code(language, d) {
      const values = d.values.join(", ");
      return out(language, {
        python: `def solve():\n    queue = [${values}]\n    total = 0\n    for _ in range(3):\n        total += queue.pop(0)\n    print(total)\n\nsolve()`,
        javascript: `function solve() {\n  const queue = [${values}];\n  let total = 0;\n  for (let i = 0; i < 3; i++) total += queue.shift();\n  console.log(total);\n}\n\nsolve();`,
        cpp: `void solve() {\n  queue<int> values;\n  for (int x : vector<int>{${values}}) values.push(x);\n  int total = 0;\n  for (int i = 0; i < 3; i++) { total += values.front(); values.pop(); }\n  cout << total;\n}\n\nsolve();`,
      });
    },
  },
  {
    division: 2,
    title: "Recursive factorial",
    tags: ["recursion", "function"],
    build(v) {
      const value = 3 + (v % 5);
      let answer = 1;
      for (let i = 2; i <= value; i++) answer *= i;
      return { value, answer, explanation: "Each call multiplies by the factorial of the previous integer." };
    },
    code(language, d) {
      return out(language, {
        python: `def factorial(n):\n    if n <= 1:\n        return 1\n    return n * factorial(n - 1)\n\ndef solve():\n    print(factorial(${d.value}))\n\nsolve()`,
        javascript: `function factorial(n) {\n  if (n <= 1) return 1;\n  return n * factorial(n - 1);\n}\nfunction solve() { console.log(factorial(${d.value})); }\n\nsolve();`,
        cpp: `int factorial(int n) {\n  if (n <= 1) return 1;\n  return n * factorial(n - 1);\n}\nvoid solve() { cout << factorial(${d.value}); }\n\nsolve();`,
      });
    },
  },
  {
    division: 3,
    title: "Linear search",
    tags: ["searching", "array"],
    build(v) {
      const values = [8, 3, 11, 6, 14, 2].map((x) => x + v), index = v % values.length;
      return { values, target: values[index], answer: index, explanation: "Linear search checks items from left to right." };
    },
    code(language, d) {
      const values = d.values.join(", ");
      return out(language, {
        python: `def find(values, target):\n    for index, value in enumerate(values):\n        if value == target:\n            return index\n    return -1\n\ndef solve():\n    print(find([${values}], ${d.target}))\n\nsolve()`,
        javascript: `function find(values, target) {\n  for (let i = 0; i < values.length; i++) if (values[i] === target) return i;\n  return -1;\n}\nfunction solve() { console.log(find([${values}], ${d.target})); }\n\nsolve();`,
        cpp: `int findValue(vector<int> values, int target) {\n  for (int i = 0; i < values.size(); i++) if (values[i] == target) return i;\n  return -1;\n}\nvoid solve() { cout << findValue({${values}}, ${d.target}); }\n\nsolve();`,
      });
    },
  },
  {
    division: 3,
    title: "Binary search",
    tags: ["searching", "binary-search"],
    build(v) {
      const values = Array.from({ length: 7 }, (_, i) => v + 2 + i * 3), index = (v * 2) % values.length;
      return { values, target: values[index], answer: index, explanation: "Binary search repeatedly discards half of the sorted range." };
    },
    code(language, d) {
      const values = d.values.join(", ");
      return out(language, {
        python: `def search(values, target):\n    left, right = 0, len(values) - 1\n    while left <= right:\n        mid = (left + right) // 2\n        if values[mid] == target: return mid\n        if values[mid] < target: left = mid + 1\n        else: right = mid - 1\n    return -1\n\ndef solve(): print(search([${values}], ${d.target}))\n\nsolve()`,
        javascript: `function search(values, target) {\n  let left = 0, right = values.length - 1;\n  while (left <= right) {\n    const mid = Math.floor((left + right) / 2);\n    if (values[mid] === target) return mid;\n    if (values[mid] < target) left = mid + 1; else right = mid - 1;\n  }\n  return -1;\n}\nfunction solve() { console.log(search([${values}], ${d.target})); }\n\nsolve();`,
        cpp: `int search(vector<int> values, int target) {\n  int left = 0, right = values.size() - 1;\n  while (left <= right) {\n    int mid = (left + right) / 2;\n    if (values[mid] == target) return mid;\n    if (values[mid] < target) left = mid + 1; else right = mid - 1;\n  }\n  return -1;\n}\nvoid solve() { cout << search({${values}}, ${d.target}); }\n\nsolve();`,
      });
    },
  },
  {
    division: 3,
    title: "One bubble-sort pass",
    tags: ["sorting", "bubble-sort"],
    build(v) {
      const base = [5, 1, 4, 2, 3, 7, 6, 8];
      const values = [...base.slice(v), ...base.slice(0, v)].slice(0, 6);
      const result = [...values];
      for (let i = 0; i < result.length - 1; i++) if (result[i] > result[i + 1]) [result[i], result[i + 1]] = [result[i + 1], result[i]];
      return { values, answer: text(result), explanation: "Larger adjacent values swap and move one step to the right." };
    },
    code(language, d) {
      const values = d.values.join(", ");
      return out(language, {
        python: `def solve():\n    values = [${values}]\n    for i in range(len(values) - 1):\n        if values[i] > values[i + 1]:\n            values[i], values[i + 1] = values[i + 1], values[i]\n    print(*values)\n\nsolve()`,
        javascript: `function solve() {\n  const values = [${values}];\n  for (let i = 0; i < values.length - 1; i++)\n    if (values[i] > values[i + 1]) [values[i], values[i + 1]] = [values[i + 1], values[i]];\n  console.log(values.join(" "));\n}\n\nsolve();`,
        cpp: `void solve() {\n  vector<int> values = {${values}};\n  for (int i = 0; i + 1 < values.size(); i++)\n    if (values[i] > values[i + 1]) swap(values[i], values[i + 1]);\n  for (int x : values) cout << x << " ";\n}\n\nsolve();`,
      });
    },
  },
  {
    division: 3,
    title: "Selection sort",
    tags: ["sorting", "selection-sort"],
    build(v) {
      const values = [7 + v, 2 + v, 9 + v, 1 + v, 5 + v];
      return { values, answer: text([...values].sort((a, b) => a - b)), explanation: "Each position receives the smallest remaining value." };
    },
    code(language, d) {
      const values = d.values.join(", ");
      return out(language, {
        python: `def solve():\n    values = [${values}]\n    for i in range(len(values)):\n        low = min(range(i, len(values)), key=values.__getitem__)\n        values[i], values[low] = values[low], values[i]\n    print(*values)\n\nsolve()`,
        javascript: `function solve() {\n  const values = [${values}];\n  for (let i = 0; i < values.length; i++) {\n    let low = i;\n    for (let j = i + 1; j < values.length; j++) if (values[j] < values[low]) low = j;\n    [values[i], values[low]] = [values[low], values[i]];\n  }\n  console.log(values.join(" "));\n}\n\nsolve();`,
        cpp: `void solve() {\n  vector<int> values = {${values}};\n  for (int i = 0; i < values.size(); i++) {\n    int low = i;\n    for (int j = i + 1; j < values.size(); j++) if (values[j] < values[low]) low = j;\n    swap(values[i], values[low]);\n  }\n  for (int x : values) cout << x << " ";\n}\n\nsolve();`,
      });
    },
  },
  {
    division: 3,
    title: "Follow linked nodes",
    tags: ["linked-list", "data-structure"],
    build(v) {
      const values = [10 + v, 20 + v, 30 + v, 40 + v];
      return { values, answer: text([values[0], values[2], values[1], values[3]]), explanation: "Traversal follows next indices rather than array order." };
    },
    code(language, d) {
      const values = d.values.join(", ");
      return out(language, {
        python: `def solve():\n    values = [${values}]\n    next_node = [2, 3, 1, -1]\n    node, result = 0, []\n    while node != -1:\n        result.append(values[node])\n        node = next_node[node]\n    print(*result)\n\nsolve()`,
        javascript: `function solve() {\n  const values = [${values}], next = [2, 3, 1, -1], result = [];\n  let node = 0;\n  while (node !== -1) { result.push(values[node]); node = next[node]; }\n  console.log(result.join(" "));\n}\n\nsolve();`,
        cpp: `void solve() {\n  vector<int> values = {${values}}, next = {2, 3, 1, -1}, result;\n  int node = 0;\n  while (node != -1) { result.push_back(values[node]); node = next[node]; }\n  for (int x : result) cout << x << " ";\n}\n\nsolve();`,
      });
    },
  },
  {
    division: 4,
    title: "In-order tree traversal",
    tags: ["tree", "traversal"],
    build(v) {
      const values = [4, 2, 6, 1, 3, 5, 7].map((x) => x + v);
      return { values, answer: text([...values].sort((a, b) => a - b)), explanation: "In-order traversal visits left subtree, node, then right subtree." };
    },
    code(language, d) {
      const values = d.values.join(", ");
      return out(language, {
        python: `def walk(node, values, left, right, result):\n    if node == -1: return\n    walk(left[node], values, left, right, result)\n    result.append(values[node])\n    walk(right[node], values, left, right, result)\n\ndef solve():\n    values = [${values}]\n    result = []\n    walk(0, values, [1, 3, 5, -1, -1, -1, -1], [2, 4, 6, -1, -1, -1, -1], result)\n    print(*result)\n\nsolve()`,
        javascript: `function walk(node, values, left, right, result) {\n  if (node === -1) return;\n  walk(left[node], values, left, right, result);\n  result.push(values[node]);\n  walk(right[node], values, left, right, result);\n}\nfunction solve() {\n  const values = [${values}], result = [];\n  walk(0, values, [1,3,5,-1,-1,-1,-1], [2,4,6,-1,-1,-1,-1], result);\n  console.log(result.join(" "));\n}\n\nsolve();`,
        cpp: `void walk(int node, vector<int>& values, vector<int>& left, vector<int>& right, vector<int>& result) {\n  if (node == -1) return;\n  walk(left[node], values, left, right, result);\n  result.push_back(values[node]);\n  walk(right[node], values, left, right, result);\n}\nvoid solve() {\n  vector<int> values = {${values}}, left = {1,3,5,-1,-1,-1,-1}, right = {2,4,6,-1,-1,-1,-1}, result;\n  walk(0, values, left, right, result);\n  for (int x : result) cout << x << " ";\n}\n\nsolve();`,
      });
    },
  },
  {
    division: 4,
    title: "Breadth-first search",
    tags: ["graph", "bfs", "queue"],
    build(v) {
      const start = v % 5;
      const graph = [[1, 2], [3], [3, 4], [4], []];
      const queue = [start], seen = new Set([start]), result = [];
      while (queue.length) {
        const node = queue.shift(); result.push(node);
        for (const next of graph[node]) if (!seen.has(next)) { seen.add(next); queue.push(next); }
      }
      return { start, answer: text(result), explanation: "BFS explores nodes level by level with a queue." };
    },
    code(language, d) {
      return out(language, {
        python: `def solve():\n    graph = [[1, 2], [3], [3, 4], [4], []]\n    queue, seen, result = [${d.start}], {${d.start}}, []\n    while queue:\n        node = queue.pop(0)\n        result.append(node)\n        for next_node in graph[node]:\n            if next_node not in seen:\n                seen.add(next_node); queue.append(next_node)\n    print(*result)\n\nsolve()`,
        javascript: `function solve() {\n  const graph = [[1,2],[3],[3,4],[4],[]], queue = [${d.start}], seen = new Set(queue), result = [];\n  while (queue.length) {\n    const node = queue.shift(); result.push(node);\n    for (const next of graph[node]) if (!seen.has(next)) { seen.add(next); queue.push(next); }\n  }\n  console.log(result.join(" "));\n}\n\nsolve();`,
        cpp: `void solve() {\n  vector<vector<int>> graph = {{1,2},{3},{3,4},{4},{}};\n  queue<int> nodes; nodes.push(${d.start});\n  set<int> seen = {${d.start}}; vector<int> result;\n  while (!nodes.empty()) {\n    int node = nodes.front(); nodes.pop(); result.push_back(node);\n    for (int next : graph[node]) if (!seen.count(next)) { seen.insert(next); nodes.push(next); }\n  }\n  for (int x : result) cout << x << " ";\n}\n\nsolve();`,
      });
    },
  },
  {
    division: 4,
    title: "Depth-first search",
    tags: ["graph", "dfs", "recursion"],
    build(v) {
      const start = v % 5;
      const graph = [[1, 2], [3], [4], [4], []], seen = new Set(), result = [];
      const visit = (node) => { seen.add(node); result.push(node); for (const next of graph[node]) if (!seen.has(next)) visit(next); };
      visit(start);
      return { start, answer: text(result), explanation: "DFS follows one branch completely before returning." };
    },
    code(language, d) {
      return out(language, {
        python: `def visit(node, graph, seen, result):\n    seen.add(node); result.append(node)\n    for next_node in graph[node]:\n        if next_node not in seen: visit(next_node, graph, seen, result)\n\ndef solve():\n    graph, result = [[1, 2], [3], [4], [4], []], []\n    visit(${d.start}, graph, set(), result)\n    print(*result)\n\nsolve()`,
        javascript: `function visit(node, graph, seen, result) {\n  seen.add(node); result.push(node);\n  for (const next of graph[node]) if (!seen.has(next)) visit(next, graph, seen, result);\n}\nfunction solve() {\n  const graph = [[1,2],[3],[4],[4],[]], result = [];\n  visit(${d.start}, graph, new Set(), result);\n  console.log(result.join(" "));\n}\n\nsolve();`,
        cpp: `void visit(int node, vector<vector<int>>& graph, set<int>& seen, vector<int>& result) {\n  seen.insert(node); result.push_back(node);\n  for (int next : graph[node]) if (!seen.count(next)) visit(next, graph, seen, result);\n}\nvoid solve() {\n  vector<vector<int>> graph = {{1,2},{3},{4},{4},{}}; vector<int> result; set<int> seen;\n  visit(${d.start}, graph, seen, result);\n  for (int x : result) cout << x << " ";\n}\n\nsolve();`,
      });
    },
  },
  {
    division: 4,
    title: "Merge sorted arrays",
    tags: ["sorting", "merge", "two-pointers"],
    build(v) {
      const left = [1 + v, 4 + v, 8 + v], right = [2 + v, 3 + v, 9 + v];
      return { left, right, answer: text([...left, ...right].sort((a, b) => a - b)), explanation: "The smaller front value is repeatedly copied into the result." };
    },
    code(language, d) {
      const left = d.left.join(", "), right = d.right.join(", ");
      return out(language, {
        python: `def solve():\n    left, right, result = [${left}], [${right}], []\n    while left and right:\n        result.append((left if left[0] < right[0] else right).pop(0))\n    result += left + right\n    print(*result)\n\nsolve()`,
        javascript: `function solve() {\n  const left = [${left}], right = [${right}], result = [];\n  while (left.length && right.length) result.push((left[0] < right[0] ? left : right).shift());\n  result.push(...left, ...right);\n  console.log(result.join(" "));\n}\n\nsolve();`,
        cpp: `void solve() {\n  vector<int> left = {${left}}, right = {${right}}, result; int i = 0, j = 0;\n  while (i < left.size() && j < right.size()) result.push_back(left[i] < right[j] ? left[i++] : right[j++]);\n  while (i < left.size()) result.push_back(left[i++]);\n  while (j < right.size()) result.push_back(right[j++]);\n  for (int x : result) cout << x << " ";\n}\n\nsolve();`,
      });
    },
  },
  {
    division: 4,
    title: "Maximum sliding window",
    tags: ["array", "sliding-window"],
    build(v) {
      const values = [2, 5, 1, 7, 3, 6].map((x, i) => x + ((v + i) % 3)), size = 3;
      let answer = 0;
      for (let i = 0; i <= values.length - size; i++) answer = Math.max(answer, values.slice(i, i + size).reduce((a, b) => a + b, 0));
      return { values, size, answer, explanation: "The window sum is updated for every consecutive group of three." };
    },
    code(language, d) {
      const values = d.values.join(", ");
      return out(language, {
        python: `def solve():\n    values, size = [${values}], ${d.size}\n    best = sum(values[:size])\n    current = best\n    for i in range(size, len(values)):\n        current += values[i] - values[i - size]\n        best = max(best, current)\n    print(best)\n\nsolve()`,
        javascript: `function solve() {\n  const values = [${values}], size = ${d.size};\n  let current = values.slice(0, size).reduce((a, b) => a + b, 0), best = current;\n  for (let i = size; i < values.length; i++) { current += values[i] - values[i - size]; best = Math.max(best, current); }\n  console.log(best);\n}\n\nsolve();`,
        cpp: `void solve() {\n  vector<int> values = {${values}}; int size = ${d.size}, current = 0;\n  for (int i = 0; i < size; i++) current += values[i];\n  int best = current;\n  for (int i = size; i < values.size(); i++) { current += values[i] - values[i - size]; best = max(best, current); }\n  cout << best;\n}\n\nsolve();`,
      });
    },
  },
  {
    division: 5,
    title: "Dynamic Fibonacci",
    tags: ["dynamic-programming", "sequence"],
    build(v) {
      const value = 5 + v;
      let a = 0, b = 1;
      for (let i = 0; i < value; i++) [a, b] = [b, a + b];
      return { value, answer: a, explanation: "Each table entry is the sum of the previous two." };
    },
    code(language, d) {
      return out(language, {
        python: `def solve():\n    values = [0, 1]\n    for _ in range(2, ${d.value + 1}): values.append(values[-1] + values[-2])\n    print(values[${d.value}])\n\nsolve()`,
        javascript: `function solve() {\n  const values = [0, 1];\n  for (let i = 2; i <= ${d.value}; i++) values.push(values[i - 1] + values[i - 2]);\n  console.log(values[${d.value}]);\n}\n\nsolve();`,
        cpp: `void solve() {\n  vector<int> values = {0, 1};\n  for (int i = 2; i <= ${d.value}; i++) values.push_back(values[i - 1] + values[i - 2]);\n  cout << values[${d.value}];\n}\n\nsolve();`,
      });
    },
  },
  {
    division: 5,
    title: "Fewest coins",
    tags: ["dynamic-programming", "coin-change"],
    build(v) {
      const target = 6 + v, coins = [1, 3, 4], best = Array(target + 1).fill(target + 1); best[0] = 0;
      for (let amount = 1; amount <= target; amount++) for (const coin of coins) if (coin <= amount) best[amount] = Math.min(best[amount], best[amount - coin] + 1);
      return { target, answer: best[target], explanation: "The table stores the fewest coins needed for every smaller amount." };
    },
    code(language, d) {
      return out(language, {
        python: `def solve():\n    target, coins = ${d.target}, [1, 3, 4]\n    best = [0] + [target + 1] * target\n    for amount in range(1, target + 1):\n        for coin in coins:\n            if coin <= amount: best[amount] = min(best[amount], best[amount - coin] + 1)\n    print(best[target])\n\nsolve()`,
        javascript: `function solve() {\n  const target = ${d.target}, coins = [1,3,4], best = [0, ...Array(target).fill(target + 1)];\n  for (let amount = 1; amount <= target; amount++)\n    for (const coin of coins) if (coin <= amount) best[amount] = Math.min(best[amount], best[amount - coin] + 1);\n  console.log(best[target]);\n}\n\nsolve();`,
        cpp: `void solve() {\n  int target = ${d.target}; vector<int> coins = {1,3,4}, best(target + 1, target + 1); best[0] = 0;\n  for (int amount = 1; amount <= target; amount++)\n    for (int coin : coins) if (coin <= amount) best[amount] = min(best[amount], best[amount - coin] + 1);\n  cout << best[target];\n}\n\nsolve();`,
      });
    },
  },
  {
    division: 5,
    title: "Union and find",
    tags: ["disjoint-set", "graph"],
    build(v) {
      const connected = v % 2 === 0;
      return { query: connected ? [0, 3] : [0, 4], answer: connected ? "yes" : "no", explanation: "Union operations connect 0, 1, 2 and 3; node 4 stays separate." };
    },
    code(language, d) {
      return out(language, {
        python: `def solve():\n    parent = list(range(5))\n    def find(x):\n        while x != parent[x]: x = parent[x]\n        return x\n    def union(a, b): parent[find(b)] = find(a)\n    union(0, 1); union(2, 3); union(1, 2)\n    print("yes" if find(${d.query[0]}) == find(${d.query[1]}) else "no")\n\nsolve()`,
        javascript: `function solve() {\n  const parent = [0,1,2,3,4];\n  const find = x => { while (x !== parent[x]) x = parent[x]; return x; };\n  const union = (a, b) => parent[find(b)] = find(a);\n  union(0,1); union(2,3); union(1,2);\n  console.log(find(${d.query[0]}) === find(${d.query[1]}) ? "yes" : "no");\n}\n\nsolve();`,
        cpp: `void solve() {\n  vector<int> parent = {0,1,2,3,4};\n  auto find = [&](int x) { while (x != parent[x]) x = parent[x]; return x; };\n  auto unite = [&](int a, int b) { parent[find(b)] = find(a); };\n  unite(0,1); unite(2,3); unite(1,2);\n  cout << (find(${d.query[0]}) == find(${d.query[1]}) ? "yes" : "no");\n}\n\nsolve();`,
      });
    },
  },
  {
    division: 5,
    title: "Build a min heap",
    tags: ["heap", "tree", "array"],
    build(v) {
      const source = [7, 3, 5, 1, 4, 8, 2, 6];
      const values = [...source.slice(v), ...source.slice(0, v)].slice(0, 5), heap = [];
      for (const value of values) {
        heap.push(value); let i = heap.length - 1;
        while (i) { const p = Math.floor((i - 1) / 2); if (heap[p] <= heap[i]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; }
      }
      return { values, answer: text(heap), explanation: "Each inserted value moves upward until its parent is no larger." };
    },
    code(language, d) {
      const values = d.values.join(", ");
      return out(language, {
        python: `def push(heap, value):\n    heap.append(value); i = len(heap) - 1\n    while i:\n        parent = (i - 1) // 2\n        if heap[parent] <= heap[i]: break\n        heap[parent], heap[i] = heap[i], heap[parent]\n        i = parent\n\ndef solve():\n    heap = []\n    for value in [${values}]: push(heap, value)\n    print(*heap)\n\nsolve()`,
        javascript: `function push(heap, value) {\n  heap.push(value); let i = heap.length - 1;\n  while (i) {\n    const parent = Math.floor((i - 1) / 2);\n    if (heap[parent] <= heap[i]) break;\n    [heap[parent], heap[i]] = [heap[i], heap[parent]]; i = parent;\n  }\n}\nfunction solve() { const heap = []; for (const value of [${values}]) push(heap, value); console.log(heap.join(" ")); }\n\nsolve();`,
        cpp: `void push(vector<int>& heap, int value) {\n  heap.push_back(value); int i = heap.size() - 1;\n  while (i) {\n    int parent = (i - 1) / 2; if (heap[parent] <= heap[i]) break;\n    swap(heap[parent], heap[i]); i = parent;\n  }\n}\nvoid solve() {\n  vector<int> heap; for (int value : vector<int>{${values}}) push(heap, value);\n  for (int x : heap) cout << x << " ";\n}\n\nsolve();`,
      });
    },
  },
  {
    division: 5,
    title: "Longest increasing subsequence",
    tags: ["dynamic-programming", "array"],
    build(v) {
      const sets = [
        [10,9,2,5,3,7,18], [3,1,2,5,4,7], [8,1,6,2,3,9], [4,10,4,3,8,9],
        [7,2,5,3,6,4,9], [1,5,2,3,4,0], [9,8,1,2,7,3,4], [2,6,3,4,1,5],
      ];
      const values = sets[v], best = Array(values.length).fill(1);
      for (let right = 0; right < values.length; right++) for (let left = 0; left < right; left++) if (values[left] < values[right]) best[right] = Math.max(best[right], best[left] + 1);
      return { values, answer: Math.max(...best), explanation: "The table records the best increasing subsequence ending at each position." };
    },
    code(language, d) {
      const values = d.values.join(", ");
      return out(language, {
        python: `def solve():\n    values = [${values}]\n    best = [1] * len(values)\n    for right in range(len(values)):\n        for left in range(right):\n            if values[left] < values[right]: best[right] = max(best[right], best[left] + 1)\n    print(max(best))\n\nsolve()`,
        javascript: `function solve() {\n  const values = [${values}], best = Array(values.length).fill(1);\n  for (let right = 0; right < values.length; right++)\n    for (let left = 0; left < right; left++) if (values[left] < values[right]) best[right] = Math.max(best[right], best[left] + 1);\n  console.log(Math.max(...best));\n}\n\nsolve();`,
        cpp: `void solve() {\n  vector<int> values = {${values}}, best(values.size(), 1);\n  for (int right = 0; right < values.size(); right++)\n    for (int left = 0; left < right; left++) if (values[left] < values[right]) best[right] = max(best[right], best[left] + 1);\n  cout << *max_element(best.begin(), best.end());\n}\n\nsolve();`,
      });
    },
  },
];

for (const language of languages) {
  let number = 0;
  for (let division = 1; division <= 5; division++) {
    const group = recipes.filter((recipe) => recipe.division === division);
    for (let variant = 0; variant < 8; variant++) {
      const level = (division - 1) * 8 + variant + 1;
      for (const recipe of group) add(language, recipe, variant, ++number, level);
    }
  }
}

if (problems.length !== 600) throw new Error(`Expected 600 questions, found ${problems.length}`);
if (problems.some((problem) => problem.tags.length > 3)) throw new Error("A question has more than three tags");

await writeFile(new URL("../data/problems.json", import.meta.url), `${JSON.stringify(problems, null, 2)}\n`);
console.log("Generated 200 questions each for Python, JavaScript and C++.");
