const toolbar = document.querySelector('.toolbar');
const printButton = toolbar?.querySelector('#print');

if (toolbar && printButton && typeof window.HTMLDialogElement?.prototype.showModal === 'function') {
  const docked = document.body.hasAttribute('data-chatbot-quick-launch');
  const viewport = window.visualViewport;
  const dialog = document.createElement('dialog');
  dialog.id = 'smart-factory-chatbot';
  dialog.className = 'chatbot';
  dialog.setAttribute('aria-labelledby', 'chatbot-title');
  dialog.innerHTML = `
    <header class="chatbot-header">
      <div>
        <h2 id="chatbot-title">스마트공장 챗봇</h2>
        <p>회의자료와 공공 안내에 기반해 답합니다.</p>
      </div>
      <button class="chatbot-close" type="button" aria-label="챗봇 닫기" autofocus>×</button>
    </header>
    <div class="chatbot-log" role="log" aria-label="스마트공장 대화" aria-live="polite"></div>
    <div class="chatbot-quick" aria-label="추천 질문">
      <div class="chatbot-suggestions"></div>
      <button class="chatbot-reset" type="button" disabled>대화 지우기</button>
    </div>
    <form class="chatbot-form">
      <label class="sr-only" for="chatbot-question">스마트공장 질문</label>
      <input id="chatbot-question" name="question" type="text" maxlength="300" required autocomplete="off" placeholder="질문을 입력하세요">
      <button type="submit" class="button primary">보내기</button>
    </form>
  `;
  document.body.append(dialog);

  function fitDockedChat() {
    if (!dialog.open || !viewport) return;
    const coveredBottom = Math.max(0, window.innerHeight - viewport.offsetTop - viewport.height);
    dialog.style.setProperty('--chatbot-viewport-height', `${viewport.height}px`);
    dialog.style.setProperty('--chatbot-viewport-bottom', `${coveredBottom}px`);
    dialog.classList.toggle('chatbot-short', viewport.height < 350);
  }

  function makeLauncher(label, className) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `button primary ${className}`;
    button.textContent = label;
    button.setAttribute('aria-haspopup', 'dialog');
    button.setAttribute('aria-controls', dialog.id);
    button.addEventListener('click', () => {
      dialog.showModal();
      if (docked) fitDockedChat();
    });
    return button;
  }

  toolbar.classList.add('toolbar-with-chatbot');
  printButton.before(makeLauncher('스마트공장 챗봇', 'chatbot-launch'));

  if (docked) {
    dialog.classList.add('chatbot-docked');
    viewport?.addEventListener('resize', fitDockedChat);
    viewport?.addEventListener('scroll', fitDockedChat);
    const quickLaunch = makeLauncher('챗봇', 'chatbot-fab');
    quickLaunch.setAttribute('aria-label', '스마트공장 챗봇 바로 열기');
    const icon = document.createElement('span');
    icon.className = 'chatbot-fab-icon';
    icon.setAttribute('aria-hidden', 'true');
    quickLaunch.prepend(icon);
    document.body.append(quickLaunch);
    if ('IntersectionObserver' in window) {
      const toolbarObserver = new IntersectionObserver(([entry]) => {
        quickLaunch.classList.toggle('is-toolbar-visible', entry.isIntersecting);
      });
      toolbarObserver.observe(printButton);
    }
  }

  const log = dialog.querySelector('.chatbot-log');
  const suggestionList = dialog.querySelector('.chatbot-suggestions');
  const form = dialog.querySelector('.chatbot-form');
  const input = dialog.querySelector('#chatbot-question');
  const reset = dialog.querySelector('.chatbot-reset');
  const close = dialog.querySelector('.chatbot-close');
  const base = new URL('.', document.currentScript.src);
  const pagePath = (url) => url.pathname.replace(/\/index(?:\.html)?$/, '/').replace(/\.html$/, '');
  let previousTopic = null;

  function appendMessage(speaker, paragraphs, links = []) {
    const message = document.createElement('article');
    message.className = `chatbot-message chatbot-${speaker}`;
    const label = document.createElement('span');
    label.className = 'sr-only';
    label.textContent = speaker === 'user' ? '내 질문' : '챗봇 답변';
    message.append(label);

    for (const text of paragraphs) {
      const paragraph = document.createElement('p');
      paragraph.textContent = text;
      message.append(paragraph);
    }

    if (links.length) {
      const list = document.createElement('ul');
      list.className = 'chatbot-links';
      list.setAttribute('aria-label', '관련 자료');
      for (const [title, path] of links) {
        const target = new URL(path, base);
        const item = document.createElement('li');
        const link = document.createElement('a');
        link.textContent = title;
        link.href = target.href;
        if (target.hash && target.origin === location.origin && pagePath(target) === pagePath(location)) {
          link.href = target.hash;
          link.addEventListener('click', (event) => {
            if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
            dialog.close();
            if (typeof window.goToMeetingSection !== 'function') return;
            event.preventDefault();
            window.goToMeetingSection(target.hash);
          });
        }
        item.append(link);
        list.append(item);
      }
      message.append(list);
    }
    log.append(message);
    return message;
  }

  function ask(question) {
    const text = question.trim();
    if (!text) return;
    input.value = '';
    appendMessage('user', [text]);
    const { topic, paragraphs, links } = getChatReply(text, previousTopic);
    previousTopic = topic;
    const reply = appendMessage('assistant', paragraphs, links);
    reset.disabled = false;
    log.scrollTop += reply.getBoundingClientRect().top - log.getBoundingClientRect().top;
  }

  function resetChat() {
    previousTopic = null;
    log.replaceChildren();
    appendMessage('assistant', ['어떤 내용이 궁금하신가요? 아래 질문을 선택하거나 직접 입력해 보세요.']);
    reset.disabled = true;
  }

  for (const question of suggestedQuestions) {
    const suggestion = document.createElement('button');
    suggestion.type = 'button';
    suggestion.textContent = question;
    suggestion.addEventListener('click', () => ask(question));
    suggestionList.append(suggestion);
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    ask(input.value);
  });
  close.addEventListener('click', () => dialog.close());
  reset.addEventListener('click', () => {
    resetChat();
    input.value = '';
    input.focus();
  });
  resetChat();
}
