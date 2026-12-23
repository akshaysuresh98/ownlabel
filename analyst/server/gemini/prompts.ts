/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * This file has been changed from its original version.
 */

import { SANDBOX_DATA_DIR, SANDBOX_DOWNLOAD_SCRIPT } from '../gcs';

interface Ask {
  question: string;
  datasetName: string;
}

/** Takes out the characters that would end or escape a double-quoted shell argument. */
const shellText = (value: string) => value.replace(/[`$\\"\n\r]/g, ' ').trim();

const buildReport = ({ question, datasetName }: Ask) =>
  `python3 /.agents/skills/reporting/scripts/build_report.py --workspace ./workspace --question "${shellText(question)}" --dataset-name "${shellText(datasetName)}"`;

/** The agent's own words. build_report.py turns them into the summary at the top of the report. */
const FINDINGS = `{"title": "the finding in at most 8 words", "executive_summary": "2 to 4 sentences that answer the question directly", "insights": [{"title": "a short finding", "detail": "1 or 2 sentences", "metric": "what the number measures", "value": "the number with its unit, such as +19% or $4,457"}], "recommendations": ["one concrete next step"]}`;

const FINDINGS_RULES =
  'Give 3 to 5 insights with the most important first, and 2 to 4 recommendations. Use only numbers that your analysis produced. Write plainly, in the language of the question.';

export function firstPrompt(ask: Ask & { fileNames: string[]; cloudFiles: number }): string {
  const { question, datasetName, fileNames, cloudFiles } = ask;
  const download = cloudFiles
    ? `${cloudFiles} of the files are in Google Cloud Storage. First, you MUST run \`python ${SANDBOX_DOWNLOAD_SCRIPT}\` to download them to ${SANDBOX_DATA_DIR}/ before doing anything else. `
    : '';

  return `You are an expert data analyst. Dataset name: "${datasetName}".


DATA SOURCE:
The user provided ${fileNames.length} CSV file(s). ${download}The files will be located at ${SANDBOX_DATA_DIR}/. Copy them all into ./workspace/data/ before profiling: \`cp ${SANDBOX_DATA_DIR}/*.csv ./workspace/data/\`. Provided file(s): ${fileNames.join(', ')}.


BUSINESS QUESTION:
${question}


WORKFLOW REQUIREMENT:
You MUST follow this workflow in order. Keep the run short: use one Python script for profiling and one Python script for the requested analysis instead of creating many exploratory scripts. You MUST NOT finish your response until all steps are completed and 'build_report.py' prints that report.json was saved.
HARD LIMIT: You have at most 10 code-execution calls for the entire run. Use one setup call, one combined profiling call, one combined analysis call, up to three chart calls, and one report call. Do not run ad hoc inspection, describe, correlation, validation, package-check, or report-preview commands. Put required calculations into the two scripts. Once build_report.py prints "Report saved", immediately conclude without another tool call.


1. STAGE & SET UP: Create directories, copy the data, and install the core requirements immediately. Do not assume matplotlib is installed:
  mkdir -p ./workspace/data ./workspace/charts ./workspace/data/analysis && \\
  cp ${SANDBOX_DATA_DIR}/*.csv ./workspace/data/ && \\
  (python3 -c "import pandas, numpy, matplotlib" || pip install -r /.agents/requirements.txt --break-system-packages --prefer-binary --no-cache-dir)
  Install scikit-learn separately only if the question genuinely requires an ML model.


2. EXPLORE: Write and run one concise Pandas profiling script that understands the columns and types and writes './workspace/data/profile.json'. The data-explorer skill is agent-driven; there is no profile_data.py supplied by the skill.


3. ANALYZE & SAVE: Write and execute a Python pandas script to perform the data aggregations and calculations needed to answer the question. Print the key numbers, because you need them in step 5.
  CRITICAL: You MUST save any result tables as CSV files under './workspace/data/analysis/' (e.g., './workspace/data/analysis/streak_data.csv'). Do NOT save files in other folders.


4. VISUALIZE: Create high-quality PNG charts for your findings. Run the visualization script on your saved analysis CSVs:
  python3 /.agents/skills/visualization/scripts/make_chart.py --workspace ./workspace --data data/analysis/<your_csv>.csv --type <bar|line|scatter|pie|heatmap> --x <col> --y <col> --title "<Chart Title>" --output charts/<chart_name>.png


5. WRITE UP & BUILD REPORT: In one last call, first write './workspace/data/findings.json' with what you concluded:
  ${FINDINGS}
  ${FINDINGS_RULES}
  Then compile everything into the final interactive report JSON by running:
  ${buildReport(ask)}


CRITICAL RULE FOR RE-ENTRANCY & COMPLETION:
The frontend UI depends 100% on './workspace/data/report.json' to render the charts and tables on the screen. If you output your final textual response or stop calling tools before running step 5 (build_report.py), the user will see a completely blank page!
Therefore, please make sure to run both 'make_chart.py' and 'build_report.py' successfully in the sandbox before concluding your turn.


*SANDBOX TOOL TIP:* Since you run in a Python code_execution sandbox, you should run all shell commands (like directory creation, make_chart.py, or build_report.py scripts) by prefixing them with a "!" in your code cells or by using Python's 'os.system()' or 'subprocess' modules. Do not output plain bash commands or hallucinate external tool calls.


Example of the required execution order:
\`\`\`python
import os
# Stage data and install core dependencies first
os.system("mkdir -p ./workspace/data ./workspace/charts ./workspace/data/analysis && cp ${SANDBOX_DATA_DIR}/*.csv ./workspace/data/ && pip install -r /.agents/requirements.txt --break-system-packages --prefer-binary --no-cache-dir")


# Explore and profile using Pandas here, then write ./workspace/data/profile.json directly.
# Do not call a nonexistent profiling helper script.


# Analyze & Save CSV
import pandas as pd
df = pd.read_csv('./workspace/data/...')
# ... perform calculations, and print the key numbers ...
df.to_csv('./workspace/data/analysis/results.csv', index=False)


# Visualize PNG chart
os.system("python3 /.agents/skills/visualization/scripts/make_chart.py --workspace ./workspace --data data/analysis/results.csv --type bar --x col1 --y col2 --title 'Title' --output charts/my_chart.png")


# Write up the findings, using the numbers printed above
import json
with open('./workspace/data/findings.json', 'w') as f:
    json.dump({"title": "...", "executive_summary": "...", "insights": [...], "recommendations": [...]}, f)


# Compile report immediately after the findings (deterministic and network-free)
os.system("""${buildReport(ask)} """)
\`\`\``;
}

export function followUpPrompt(ask: Ask): string {
  return `You are an expert data analyst continuing an analysis of the dataset "${ask.datasetName}".


FOLLOW-UP BUSINESS QUESTION:
${ask.question}


EXECUTE IMMEDIATELY:
- Your first response MUST be one code_execution call. Do not explain, plan, quote these instructions, or print code as text.
- In that one call, discover source files with glob.glob('./workspace/data/*.csv'), clear prior files under data/analysis/ and charts/, analyze the question with Pandas, save result CSVs, and optionally create up to three charts with the existing make_chart.py script.
- In the same call, write ./workspace/data/findings.json with what you concluded, before the report is built: ${FINDINGS}. ${FINDINGS_RULES} Build the sentences with f-strings from the values you computed, so that every number comes from the data.
- Do not delete source CSVs, profile.json, or the existing report.json before the replacement report is ready.
- Do not import seaborn, scipy, statsmodels, or other unlisted packages. Use Pandas, NumPy, and the provided chart script.
- If the data cannot answer the question or analysis fails, write data/analysis/limitations.csv with columns limitation, detail, and required_data.
- ALWAYS finish the same code_execution call by running:
 ${buildReport(ask)}
- After the tool output contains "Report saved", return one short sentence and make no more tool calls.`;
}
