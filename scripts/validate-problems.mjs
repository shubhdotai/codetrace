import { readFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";

const problems = JSON.parse(
  await readFile(new URL("../data/problems.json", import.meta.url), "utf8"),
);

const normalize = (value) => value.replace(/\r\n/g, "\n").trim();
const failures = [];

for (const problem of problems) {
  const run = spawnSync("python3", ["-I", "-c", problem.code], {
    encoding: "utf8",
    timeout: 1500,
  });

  if (run.error || run.status !== 0) {
    failures.push(`${problem.id}: execution failed — ${run.error?.message ?? run.stderr.trim()}`);
    continue;
  }

  if (normalize(run.stdout) !== normalize(problem.answer)) {
    failures.push(
      `${problem.id}: expected ${JSON.stringify(problem.answer)}, received ${JSON.stringify(normalize(run.stdout))}`,
    );
  }

  if (problem.answerType === "choice") {
    if (problem.options.length !== 4 || !problem.options.includes(problem.answer)) {
      failures.push(`${problem.id}: invalid choice options`);
    }
  } else if (problem.options.length !== 0) {
    failures.push(`${problem.id}: text answer should not include options`);
  }
}

const divisions = Object.groupBy(problems, (problem) => problem.division);
for (let division = 1; division <= 5; division += 1) {
  if (divisions[division]?.length !== 20) {
    failures.push(`Division ${division}: expected 20 problems, found ${divisions[division]?.length ?? 0}`);
  }
}

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}

console.log("Validated 100 problems: code output, answer formats, and divisions all pass.");
