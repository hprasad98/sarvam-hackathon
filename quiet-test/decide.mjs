// Asks Sarvam Prism whether the companion should talk. When unsure, it stays quiet.
export const CUTOFF = 0.7;

const questions = {
  action: {
    type: "choice",
    instructions:
      "A voice companion is on a call with a person who is working. It should stay quiet unless it is needed. What should it do after the latest words?",
    criteria: {
      quiet:
        "The person is muttering, humming, thinking aloud, reading or dictating text, noting progress, or talking to somebody else",
      speak:
        "The person is asking the companion something, giving it feedback, or saying they are stuck, lost, distracted or giving up",
      finish: "The person says the whole task is complete, or that they want to stop for now",
    },
  },
};

export async function decide({ task, minute, before, heard }, key) {
  const started = performance.now();
  const response = await fetch("https://api.sarvam.ai/v2/systemone", {
    method: "POST",
    headers: { "api-subscription-key": key, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "sarvam-prism",
      state: `Task: ${task}\nMinutes into the call: ${minute}\nCompanion last said: "${before}"\nLatest words heard by the microphone: "${heard}"`,
      questions,
    }),
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) throw new Error(`Sarvam returned ${response.status}: ${(await response.text()).slice(0, 200)}`);
  const { answers, usage } = await response.json();
  const { choice, probabilities } = answers.action;
  return { choice, probabilities, tokens: usage?.input_tokens ?? 0, ms: Math.round(performance.now() - started) };
}

export const withCutoff = ({ choice, probabilities }, cutoff = CUTOFF) =>
  choice !== "quiet" && probabilities[choice] < cutoff ? "quiet" : choice;
