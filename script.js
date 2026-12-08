
const form = document.querySelector("#search-form");
const input = document.querySelector("#keyword-input");
const questionCountInput = document.querySelector("#question-count");
const statusText = document.querySelector("#status");
const result = document.querySelector("#result");
const summary = document.querySelector("#summary");
const quizList = document.querySelector("#quiz-list");
const feedback = document.querySelector("#quiz-feedback");
const searchButton = document.querySelector("#search-button");

let currentQuestions = [];
let searchNumber = 0;

// 추천 키워드 클릭
document.querySelectorAll(".chip").forEach(button => {
  button.addEventListener("click", () => {
    input.value = button.dataset.keyword;
    form.requestSubmit();
  });
});

// 검색
form.addEventListener("submit", async event => {
  event.preventDefault();

  const keyword = input.value.trim();

  if (!keyword) return;

  const requestNumber = ++searchNumber;

  let requestedCount = Number(questionCountInput.value);

  if (!Number.isFinite(requestedCount)) requestedCount = 3;

  requestedCount = Math.max(1, Math.min(10, Math.floor(requestedCount)));
  questionCountInput.value = requestedCount;

  statusText.textContent = "상세한 정보를 찾고 있어요...";
  searchButton.disabled = true;
  result.classList.add("hidden");
  feedback.classList.add("hidden");
  quizList.innerHTML = "";

  try {
    const url = new URL("https://ko.wikipedia.org/w/api.php");

    url.search = new URLSearchParams({
      action: "query",
      format: "json",
      formatversion: "2",
      prop: "extracts",
      titles: keyword,
      explaintext: "1",
      exchars: "5000",
      origin: "*"
    }).toString();

    const response = await fetch(url);

    if (!response.ok) {
      throw new Error("검색 결과를 가져오지 못했어요.");
    }

    const data = await response.json();

    if (requestNumber !== searchNumber) return;

    const page = data.query?.pages?.[0];

    if (!page || page.missing || !page.extract) {
      throw new Error("이 키워드의 설명을 찾지 못했어요.");
    }

    const title = page.title || keyword;
    const extract = page.extract;

    document.querySelector("#result-title").textContent = title;
    summary.textContent = extract;

    const source = document.querySelector("#source-link");
    source.href = `https://ko.wikipedia.org/wiki/${encodeURIComponent(title)}`;

    currentQuestions = makeQuestions(title, extract, requestedCount);

    renderQuestions(currentQuestions);

    result.classList.remove("hidden");

    statusText.textContent =
      `검색 완료! ${currentQuestions.length}개의 문제를 만들었어요.`;

    result.scrollIntoView({
      behavior: "smooth",
      block: "start"
    });

  } catch (error) {
    if (requestNumber === searchNumber) {
      statusText.textContent =
        error.message || "검색 중 문제가 생겼어요. 다시 시도해 주세요.";
    }
  } finally {
    if (requestNumber === searchNumber) {
      searchButton.disabled = false;
    }
  }
});


// 문장 자르기
function splitSentences(text) {
  return text
    .replace(/\s+/g, " ")
    .split(/(?<=[.!?。])\s*/)
    .map(sentence => sentence.trim())
    .filter(sentence => sentence.length > 20);
}


// 긴 문장 줄이기
function shorten(sentence) {
  const limit = 115;

  return sentence.length > limit
    ? sentence.slice(0, limit) + "…"
    : sentence;
}


// 선택지 섞기
function shuffle(items) {
  const result = [...items];

  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }

  return result;
}


// 퀴즈 생성
function makeQuestions(title, text, requestedCount = 3) {
  const sentences = splitSentences(text);

  // 문장 수가 적으면 구절 단위로 보완
  let contents = [...sentences];

  if (contents.length < requestedCount + 1) {
    const phrases = text
      .split(/[,.。;:]/)
      .map(part => part.trim())
      .filter(part => part.length > 15);

    contents = [...new Set([...contents, ...phrases])];
  }

  // 내용이 부족한 경우 생성 가능한 수만큼 출제
  if (contents.length < 2) {
    return [{
      q: `"${title}"에 대한 설명으로 알맞은 것은 무엇일까요?`,
      options: [
        text,
        "검색 결과에서 확인할 수 없는 내용입니다.",
        "본문과 관계없는 설명입니다."
      ],
      answerText: text
    }];
  }

  const count = Math.min(requestedCount, contents.length - 1);

  const questions = [];
  const usedAnswers = new Set();

  for (let i = 0; i < count; i++) {
    const targetIndex = Math.floor(
      (i * (contents.length - 1)) / Math.max(1, count - 1)
    );

    const answerSentence = contents[targetIndex];
    const answer = shorten(answerSentence);

    if (usedAnswers.has(answer)) continue;
    usedAnswers.add(answer);

    const distractors = contents
      .filter(sentence => sentence !== answerSentence)
      .map(shorten)
      .filter(option => option !== answer);

    const uniqueDistractors = [...new Set(distractors)];

    const wrongOptions = shuffle(uniqueDistractors).slice(0, 2);

    const options = shuffle([
      answer,
      ...wrongOptions
    ]);

    questions.push({
      q: `"${title}"에 관한 설명으로 다음 중 본문에 제시된 내용은 무엇일까요?`,
      options,
      answerText: answer
    });
  }

  return questions;
}


// 퀴즈 출력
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


// 정답 확인
document.querySelector("#check-answers").addEventListener("click", () => {
  if (currentQuestions.length === 0) return;

  let score = 0;
  let answered = 0;

  currentQuestions.forEach((question, index) => {
    const selected = document.querySelector(
      `input[name="question-${index}"]:checked`
    );

    const card = quizList.children[index];

    card.querySelectorAll(".option").forEach(label => {
      label.classList.remove("correct", "incorrect");

      const radio = label.querySelector("input");

      if (radio.value === question.answerText) {
        label.classList.add("correct");
      }

      if (radio.checked) {
        answered++;

        if (radio.value === question.answerText) {
          score++;
        } else {
          label.classList.add("incorrect");
        }
      }
    });
  });

  if (answered < currentQuestions.length) {
    feedback.textContent =
      `아직 ${currentQuestions.length - answered}문제가 남아 있어요. 모든 문제에 답해 보세요!`;
  } else {
    feedback.textContent =
      `🎉 결과: ${score} / ${currentQuestions.length}개 정답!`;
  }

  feedback.classList.remove("hidden");
});
