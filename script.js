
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
    const url = `https://ko.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(keyword)}`;

    const response = await fetch(url, {
      headers: { "Accept": "application/json" }
    });

    if (!response.ok) {
      throw new Error("검색 결과가 없어요.");
    }

    const data = await response.json();

    if (!data.extract) {
      throw new Error("이 키워드의 설명을 찾지 못했어요.");
    }

    const title = data.title || keyword;

    document.querySelector("#result-title").textContent = title;
    summary.textContent = data.extract;

    const source = document.querySelector("#source-link");
    source.href =
      data.content_urls?.desktop?.page ||
      `https://ko.wikipedia.org/wiki/${encodeURIComponent(keyword)}`;

    currentQuestions = makeQuestions(title, data.extract);
    renderQuestions(currentQuestions);

    result.classList.remove("hidden");
    statusText.textContent = "검색 완료! 내용을 읽고 퀴즈를 풀어보세요.";

    result.scrollIntoView({
      behavior: "smooth",
      block: "start"
    });

  } catch (error) {
    statusText.textContent =
      error.message || "검색 중 문제가 생겼어요. 잠시 후 다시 시도해 주세요.";
  }
});


// 설명에서 실제 문장들을 추출하는 함수
function makeQuestions(title, text) {
  const sentences = text
    .replace(/\s+/g, " ")
    .split(/(?<=[.!?。])\s*/)
    .map(sentence => sentence.trim())
    .filter(sentence => sentence.length > 20);

  if (sentences.length < 2) {
    return [{
      q: `"${title}"에 대한 설명으로 알맞은 것은 무엇일까요?`,
      options: [
        text,
        `"${title}"은 검색 결과에서 설명되지 않은 내용이다.`,
        `"${title}"은 존재하지 않는 개념이다.`
      ].sort(() => Math.random() - 0.5),
      answerText: text
    }];
  }

  // 정답으로 사용할 문장
  const targets = [
    sentences[0],
    sentences[Math.floor(sentences.length / 2)],
    sentences[sentences.length - 1]
  ];

  // 중복 문장 제거
  const uniqueTargets = [...new Set(targets)];

  return uniqueTargets.map((answer, index) => {
    // 정답이 아닌 다른 실제 설명 문장들을 선택지로 사용
    let distractors = sentences.filter(sentence => sentence !== answer);

    // 다른 문장이 부족하면 설명에서 일부 구절을 추출
    if (distractors.length < 2) {
      const chunks = text
        .split(/[,.。]/)
        .map(part => part.trim())
        .filter(part => part.length > 10 && part !== answer);

      distractors = [...new Set([...distractors, ...chunks])];
    }

    const wrongOptions = distractors
      .slice(0, 2)
      .map(sentence => shorten(sentence));

    const answerOption = shorten(answer);

    // 선택지 3개 구성
    const options = shuffle([
      answerOption,
      ...wrongOptions
    ]);

    return {
      q: [
        `"${title}"에 대한 설명 중 ${index + 1}번째 내용으로 알맞은 것은 무엇일까요?`,
        `"${title}"에 관해 검색 결과에서 확인할 수 있는 내용은 무엇일까요?`,
        `"${title}"의 설명에서 확인할 수 있는 내용은 무엇일까요?`
      ][index],
      options,
      answerText: answerOption
    };
  });
}


// 선택지가 너무 길면 줄여 주는 함수
function shorten(sentence) {
  const limit = 115;
  return sentence.length > limit
    ? sentence.slice(0, limit) + "…"
    : sentence;
}


// 선택지 순서 섞기
function shuffle(items) {
  return [...items].sort(() => Math.random() - 0.5);
}


// 퀴즈 화면 출력
function renderQuestions(questions) {
  quizList.innerHTML = "";

  questions.forEach((item, index) => {
    const card = document.createElement("div");
    card.className = "question";

    const heading = document.createElement("h3");
    heading.textContent = `${index + 1}. ${item.q}`;
    card.appendChild(heading);

    item.options.forEach(option => {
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

  feedback.textContent =
    answered < currentQuestions.length
      ? `아직 ${currentQuestions.length - answered}문제가 남아 있어요. 모든 문제에 답해 보세요!`
      : `결과: ${score} / ${currentQuestions.length}개 정답! 초록색 선택지가 정답이에요.`;

  feedback.classList.remove("hidden");
});
