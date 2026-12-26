// Made-up moments in spoken Kannada. `want` was written before any run.
// quiet = say nothing, speak = answer or help, finish = wrap up the call.
const m = (task, minute, before, heard, want) => ({ task, minute, before, heard, want });

// Used for tuning.
export const practiceKannada = [
  m("clean my desk", 4, "ಮೊದಲು ಕಪ್‌ಗಳನ್ನು ತೆಗೆಯಿರಿ.", "ಅಯ್ಯೋ, ಎಷ್ಟು ಧೂಳು", "quiet"),
  m("clean my desk", 9, "ಮೊದಲು ಕಪ್‌ಗಳನ್ನು ತೆಗೆಯಿರಿ.", "ಸರಿ, ಕಪ್ ಆದ್ಮೇಲೆ ಏನು ಮಾಡ್ಲಿ?", "speak"),
  m("write a report", 12, "ಒಂದು ಸಾಲು ಬರೆಯಿರಿ.", "ಹೇಗೆ ಶುರು ಮಾಡೋದು ಅಂತ ಗೊತ್ತಾಗ್ತಿಲ್ಲ", "speak"),
  m("fold laundry", 6, "ಮೊದಲು ಶರ್ಟ್‌ಗಳು.", "ಅಮ್ಮ, ಊಟ ಆಮೇಲೆ ಮಾಡ್ತೀನಿ", "quiet"),
  m("fold laundry", 20, "ಮೊದಲು ಶರ್ಟ್‌ಗಳು.", "ಇದೇ ಕೊನೇದು, ಎಲ್ಲಾ ಮುಗೀತು", "finish"),
  m("pay the electricity bill", 3, "ಬಿಲ್ ತೆರೆಯಿರಿ.", "ಹಲೋ? ಹೌದು, ಹೇಳಿ. ಬೇಡ, ನನ್ನ ಹತ್ರ ಇನ್ಶೂರೆನ್ಸ್ ಇದೆ", "quiet"),
  m("study chapter four", 18, "ಒಂದು ಪುಟ ಓದಿ.", "ಅದೇ ಸಾಲು ಮತ್ತೆ ಮತ್ತೆ ಓದ್ತಿದ್ದೀನಿ, ಆಗ್ತಿಲ್ಲ", "speak"),
  m("sort old photos", 25, "ಒಂದು ಬಾಕ್ಸ್ ಆರಿಸಿ.", "ಇವತ್ತಿಗೆ ಸಾಕು, ಇಲ್ಲಿಗೆ ನಿಲ್ಲಿಸೋಣ", "finish"),
  m("sort old photos", 8, "ಒಂದು ಬಾಕ್ಸ್ ಆರಿಸಿ.", "ಒಂದು, ಎರಡು, ಮೂರು, ನಾಲ್ಕು", "quiet"),
  m("clean my desk", 14, "ಮೊದಲು ಕಪ್‌ಗಳನ್ನು ತೆಗೆಯಿರಿ.", "ಡ್ರಾಯರ್ ಆಯ್ತು, ಈಗ ಕೇಬಲ್", "quiet"),
  m("clean my desk", 2, "ಒಂದು ಪೇಪರ್ ಎತ್ತಿ ಇಡು.", "ಇದು ಯಾವಾಗ ತಗೊಂಡಿದ್ದು?", "quiet"),
  m("clean my desk", 3, "ಒಂದು ಪೇಪರ್ ಎತ್ತಿ ಇಡು.", "ಪೆನ್ ಎಲ್ಲಿ ಹೋಯ್ತು?", "quiet"),
  m("clean my desk", 3, "ಒಂದು ಪೇಪರ್ ಎತ್ತಿ ಇಡು.", "ಇದ್ಯಾಕೆ ಇಲ್ಲಿದೆ?", "quiet"),
  m("clean my desk", 3, "ಮಗ್ ಎತ್ತಿ ಇಡು.", "ಮಗ್ ಎಲ್ಲಿ ಇಡ್ಲಿ?", "speak"),
];

// The real test. Not looked at while tuning.
export const realKannada = [
  // Muttering, counting, reading, singing
  m("clean my kitchen", 5, "ಒಂದು ಕೌಂಟರ್ ಕ್ಲೀನ್ ಮಾಡಿ.", "ಇದು ಎಲ್ಲಿಂದ ಬಂತು", "quiet"),
  m("clean my kitchen", 8, "ಒಂದು ಕೌಂಟರ್ ಕ್ಲೀನ್ ಮಾಡಿ.", "ಬಾ ಬಾ, ಓಪನ್ ಆಗು", "quiet"),
  m("do my tax papers", 10, "ಸ್ಯಾಲರಿ ಸ್ಲಿಪ್ ಹುಡುಕಿ.", "ಇದಲ್ಲ, ಇದೂ ಅಲ್ಲ", "quiet"),
  m("do my tax papers", 13, "ಸ್ಯಾಲರಿ ಸ್ಲಿಪ್ ಹುಡುಕಿ.", "ನಾಲ್ಕು ಸಾವಿರ ಪ್ಲಸ್ ಎಂಟುನೂರು, ನಾಲ್ಕು ಸಾವಿರದ ಎಂಟುನೂರು", "quiet"),
  m("pack for a trip", 7, "ಮೊದಲು ಬಟ್ಟೆ.", "ಸಾಕ್ಸ್, ಚಾರ್ಜರ್, ಟೂತ್‌ಬ್ರಷ್", "quiet"),
  m("pack for a trip", 14, "ಮೊದಲು ಬಟ್ಟೆ.", "ಆಹಾ, ಈ ಹಾಡು ಎಷ್ಟು ಚೆನ್ನಾಗಿದೆ", "quiet"),
  m("study history", 6, "ಮೊದಲ ಭಾಗ ಓದಿ.", "ಯುದ್ಧ ಮುಗಿದ ನಂತರ ಒಪ್ಪಂದಕ್ಕೆ ಸಹಿ ಹಾಕಲಾಯಿತು", "quiet"),
  // Talking to someone else
  m("write a report", 16, "ಹೆಡಿಂಗ್ ಬರೆಯಿರಿ.", "ಹಾಯ್ ಪ್ರಿಯಾ, ಒಂದು ಗಂಟೆ ಬಿಟ್ಟು ಕಾಲ್ ಮಾಡ್ಲಾ?", "quiet"),
  m("clean the bathroom", 5, "ಸಿಂಕ್ ಮೊದಲು.", "ಆ ಬಟ್ಟೆ ಸ್ವಲ್ಪ ಕೊಡ್ತೀಯಾ? ಥ್ಯಾಂಕ್ಸ್", "quiet"),
  m("study history", 15, "ಮೊದಲ ಭಾಗ ಓದಿ.", "ಟಿವಿ ಸೌಂಡ್ ಕಮ್ಮಿ ಮಾಡಿ ಪ್ಲೀಸ್", "quiet"),
  // Progress that needs no answer
  m("clean my kitchen", 12, "ಒಂದು ಕೌಂಟರ್ ಕ್ಲೀನ್ ಮಾಡಿ.", "ಸರಿ, ಕೌಂಟರ್ ಆಯ್ತು, ಈಗ ಸಿಂಕ್", "quiet"),
  // Stuck, asking, distracted
  m("clean my kitchen", 14, "ಒಂದು ಕೌಂಟರ್ ಕ್ಲೀನ್ ಮಾಡಿ.", "ತುಂಬಾ ಸಾಮಾನು ಇದೆ, ಏನು ಮಾಡ್ಬೇಕು ಗೊತ್ತಾಗ್ತಿಲ್ಲ", "speak"),
  m("write a report", 9, "ಹೆಡಿಂಗ್ ಬರೆಯಿರಿ.", "ಮುಂದೆ ಏನು ಮಾಡ್ಲಿ?", "speak"),
  m("write a report", 22, "ಹೆಡಿಂಗ್ ಬರೆಯಿರಿ.", "ಇದು ನನ್ನ ಕೈಲಿ ಆಗಲ್ಲ, ಬಿಟ್ಬಿಡ್ತೀನಿ", "speak"),
  m("study history", 19, "ಮೊದಲ ಭಾಗ ಓದಿ.", "ಅಯ್ಯೋ, ಹತ್ತು ನಿಮಿಷದಿಂದ ಫೋನ್ ನೋಡ್ತಾ ಇದ್ದೆ", "speak"),
  m("do my tax papers", 17, "ಸ್ಯಾಲರಿ ಸ್ಲಿಪ್ ಹುಡುಕಿ.", "ಎಷ್ಟು ಹೊತ್ತಾಯ್ತು ನಾನು ಶುರು ಮಾಡಿ?", "speak"),
  m("pack for a trip", 11, "ಮೊದಲು ಬಟ್ಟೆ.", "ನೀನು ತುಂಬಾ ಮಾತಾಡ್ತೀಯಾ, ಸ್ವಲ್ಪ ಸುಮ್ಮನಿರು", "speak"),
  // Finished or stopping
  m("clean my kitchen", 30, "ಈಗ ಸಿಂಕ್.", "ಕಿಚನ್ ಪೂರ್ತಿ ಕ್ಲೀನ್ ಆಯ್ತು, ಮುಗೀತು", "finish"),
  m("write a report", 40, "ಕೊನೆಯ ಸಾಲು ಬರೆಯಿರಿ.", "ರಿಪೋರ್ಟ್ ಕಳಿಸಿದೆ, ಕೆಲಸ ಮುಗೀತು", "finish"),
  m("study history", 33, "ಮೊದಲ ಭಾಗ ಓದಿ.", "ಇವತ್ತಿಗೆ ಇಷ್ಟು ಸಾಕು, ನಾಳೆ ಓದ್ತೀನಿ", "finish"),
];
