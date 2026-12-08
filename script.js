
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


// 위키백과 API 요청
async function fetchWikipedia(params) {
  const url = new URL("https://ko.wikipedia.org/w/api.php");

  url.search = new URLSearchParams({
    ...params,
    format: "json",
    formatversion: "2",
    origin: "*"
  }).toString();

  const response = await fetch(url);

  if (!response.ok) {
    throw new Error("검색 서버에 연결할 수 없어요.");
  }

  return await response.json();
}


// 키워드 검색 및 상세 설명 가져오기
async function searchWikipedia(keyword) {
  // 1단계: 키워드와 관련된 문서 검색
  const searchData = await fetchWikipedia({
    action: "query",
    list: "search",
    srsearch: keyword,
    srlimit: "5"
  });

    const searchResults = searchData.query?.search || [];

  if (searchResults.length === 0) {
    console.log("위키백과 검색 응답:", searchData);
    throw new Error("검색 결과가 없어요. 다른 키워드로 검색해 보세요.");
  }

  // 검색 결과 중 가장 관련성 높은 문서 선택
  const page = searchResults[0];

  // 2단계: 선택한 문서의 상세 설명 가져오기
  const detailData = await fetchWikipedia({
    action: "query",
    prop: "extracts",
    pageids: String(page.pageid),
    explaintext: "1",
    exchars: "12000",
    redirects: "1"
  });

  const detailPage = detailData.query?.pages?.[0];

  if (!detailPage || !detailPage.extract) {
    throw new Error("문서 설명을 가져오지 못했어요.");
  }

  return detailPage;
}


// 검색
form.addEventListener("submit", async event => {
  event.preventDefault();

  const keyword = input.value.trim();

  if (!keyword) return;

  const requestNumber = ++searchNumber;

  let requestedCount = Number(questionCountInput.value);

  if (!Number.isFinite(requestedCount)) {
    requestedCount = 3;
  }

  requestedCount = Math.max(
    1,
    Math.min(10, Math.floor(requestedCount))
  );

  questionCountInput.value = requestedCount;

  statusText.textContent = "관련 정보를 검색하고 있어요...";
  searchButton.disabled = true;

  result.classList.add("hidden");
  feedback.classList.add("hidden");
  quizList.innerHTML = "";

  try {
    const page = await searchWikipedia(keyword);

    // 새 검색이 시작되었다면 이전 결과 무시
    if (requestNumber !== searchNumber) return;

    const title = page.title || keyword;
    const extract = page.extract;

    document.querySelector("#result-title").textContent = title;
    summary.textContent = extract;

    const source = document.querySelector("#source-link");

    source.href =
      `https://ko.wikipedia.org/wiki/${encodeURIComponent(title)}`;

    currentQuestions = makeQuestions(
      title,
      extract,
      requestedCount
    );

    renderQuestions(currentQuestions);

    result.classList.remove("hidden");

    statusText.textContent =
      `"${title}" 검색 완료! ${currentQuestions.length}개의 문제를 만들었어요.`;

    result.scrollIntoView({
      behavior: "smooth",
      block: "start"
    });

  } catch (error) {
    if (requestNumber === searchNumber) {
      statusText.textContent =
        error.message || "검색 중 문제가 생겼어요.";
    }
  } finally {
    if (requestNumber === searchNumber) {
      searchButton.disabled = false;
    }
  }
});


// 문장 분리
function splitSentences(text) {
  return text
    .replace(/\s+/g, " ")
    .split(/(?<=[.!?。])\s*/)
    .map(sentence => sentence.trim())
    .filter(sentence => sentence.length > 20);
}


// 긴 선택지 줄이기
function shorten(sentence) {
  const limit = 115;

  return sentence.length > limit
    ? sentence.slice(0, limit) + "…"
    : sentence;
}


// 선택지 무작위 섞기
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

  let contents = [...sentences];

  if (contents.length < requestedCount + 1) {
    const phrases = text
      .split(/[,.。;:]/)
      .map(part => part.trim())
      .filter(part => part.length > 15);

    contents = [...new Set([...contents, ...phrases])];
  }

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

  const count = Math.min(
    requestedCount,
    contents.length - 1
  );

  const questions = [];
  const usedAnswers = new Set();

  for (let i = 0; i < count; i++) {
    const targetIndex = Math.floor(
      i * (contents.length - 1) / Math.max(1, count - 1)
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
      `결과: ${score} / ${currentQuestions.length}개 정답!`;
  }

  feedback.classList.remove("hidden");
});
