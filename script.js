const form = document.querySelector("#search-form");
const input = document.querySelector("#keyword-input");
const statusText = document.querySelector("#status");
const result = document.querySelector("#result");
const summary = document.querySelector("#summary");
const quizList = document.querySelector("#quiz-list");
const feedback = document.querySelector("#quiz-feedback");
let currentQuestions = [];

document.querySelectorAll(".chip").forEach(button => {
  button.addEventListener("click", () => {
    input.value = button.dataset.keyword;
    form.requestSubmit();
  });
});

form.addEventListener("submit", async event => {
  event.preventDefault();
  const keyword = input.value.trim();
  if (!keyword) return;
  statusText.textContent = "키워드 정보를 찾고 있어요...";
  result.classList.add("hidden");
  feedback.classList.add("hidden");

  try {
    // 위키백과 공개 요약 API를 사용합니다. 별도의 API 키가 필요하지 않습니다.
    const url = `https://ko.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(keyword)}`;
    const response = await fetch(url, { headers: { "Accept": "application/json" } });
    if (!response.ok) throw new Error("검색 결과가 없어요.");
    const data = await response.json();
    if (!data.extract) throw new Error("이 키워드의 설명을 찾지 못했어요.");

    document.querySelector("#result-title").textContent = data.title || keyword;
    summary.textContent = data.extract;
    const source = document.querySelector("#source-link");
    source.href = data.content_urls?.desktop?.page || `https://ko.wikipedia.org/wiki/${encodeURIComponent(keyword)}`;

    currentQuestions = makeQuestions(data.title || keyword, data.extract);
    renderQuestions(currentQuestions);
    result.classList.remove("hidden");
    statusText.textContent = "검색 완료! 내용을 읽고 퀴즈를 풀어보세요.";
    result.scrollIntoView({ behavior: "smooth", block: "start" });
  } catch (error) {
    statusText.textContent = error.message || "검색 중 문제가 생겼어요. 잠시 후 다시 시도해 주세요.";
  }
});

function makeQuestions(title, text) {
  const sentences = text.split(/(?<=[.!?。])\s+/).filter(s => s.trim().length > 25);
  const words = text.match(/[가-힣A-Za-z0-9]{2,}/g) || [];
  const keyTerms = [...new Set(words.filter(w => w.length >= 3 && w !== title))].slice(0, 8);
  const firstSentence = sentences[0] || text.slice(0, 180);
  const secondSentence = sentences[1] || firstSentence;
  const distractors = keyTerms.filter(w => !firstSentence.includes(w));
  const wrong1 = distractors[0] || "전혀 다른 개념";
  const wrong2 = distractors[1] || "관련 없는 현상";
  const questions = [
    {
      q: `"${title}"에 대해 검색한 설명으로 가장 알맞은 것은 무엇일까요?`,
      options: shuffle([firstSentence.slice(0, 115) + (firstSentence.length > 115 ? "…" : ""), `이것은 ${wrong1}에 대한 설명입니다.`, `이것은 ${wrong2}에 대한 설명입니다.`]),
      answerText: firstSentence.slice(0, 115) + (firstSentence.length > 115 ? "…" : "")
    },
    {
      q: `검색 결과에서 "${title}"와 관련해 확인할 수 있는 내용은 무엇일까요?`,
      options: shuffle([secondSentence.slice(0, 115) + (secondSentence.length > 115 ? "…" : ""), `${wrong1}은(는) 검색 결과의 핵심 설명입니다.`, `${wrong2}은(는) 검색 결과의 핵심 설명입니다.`]),
      answerText: secondSentence.slice(0, 115) + (secondSentence.length > 115 ? "…" : "")
    },
    {
      q: `이번 검색에서 배운 내용을 확인하는 가장 좋은 방법은 무엇일까요?`,
      options: shuffle(["설명에서 핵심 개념과 특징을 다시 확인한다.", "키워드의 철자만 외우고 내용을 읽지 않는다.", "검색 결과와 상관없는 내용을 정답으로 고른다."]),
      answerText: "설명에서 핵심 개념과 특징을 다시 확인한다."
    }
  ];
  return questions;
}

function shuffle(items) {
  return [...items].sort(() => Math.random() - 0.5);
}

function renderQuestions(questions) {
  quizList.innerHTML = "";
  questions.forEach((item, index) => {
    const card = document.createElement("div");
    card.className = "question";
    const heading = document.createElement("h3");
    heading.textContent = `${index + 1}. ${item.q}`;
    card.appendChild(heading);

    item.options.forEach((option, optionIndex) => {
      const label = document.createElement("label");
      label.className = "option";
      const radio = document.createElement("input");
      radio.type = "radio";
      radio.name = `question-${index}`;
      radio.value = option;
      const text = document.createElement("span");
      text.textContent = option;
      label.append(radio, text);
      card.appendChild(label);
    });
    quizList.appendChild(card);
  });
}

document.querySelector("#check-answers").addEventListener("click", () => {
  let score = 0;
  let answered = 0;
  currentQuestions.forEach((question, index) => {
    const selected = document.querySelector(`input[name="question-${index}"]:checked`);
    const card = quizList.children[index];
    card.querySelectorAll(".option").forEach(label => {
      label.classList.remove("correct", "incorrect");
      const radio = label.querySelector("input");
      if (radio.value === question.answerText) label.classList.add("correct");
      if (radio.checked) {
        answered++;
        if (radio.value === question.answerText) score++;
        else label.classList.add("incorrect");
      }
    });
  });
  feedback.textContent = answered < currentQuestions.length
    ? `아직 ${currentQuestions.length - answered}문제가 남아 있어요. 모든 문제에 답해 보세요!`
    : `결과: ${score} / ${currentQuestions.length}개 정답! 초록색 선택지가 정답이에요.`;
  feedback.classList.remove("hidden");
});
