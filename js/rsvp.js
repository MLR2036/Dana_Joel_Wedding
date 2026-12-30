// RSVP form: add people, check answers, review, send to the Google Apps Script, then thank the sender.

// Paste your Apps Script web app URL here (see README, step 3). It ends in /exec.
const RSVP_ENDPOINT = 'https://script.google.com/macros/s/AKfycbzuc7USPPInGmaMOVrWf5tBe74Ln9EZTZs2T8OK1-YQ4l_l2ti9DqLAKRW0LyF-ZtOB/exec';

const MAX_PEOPLE = 10; // keep the same as MAX_PEOPLE_PER_REPLY in apps-script/Code.gs
// Same rule as the Apps Script, so guests see a clear message rather than a failed send.
const EMAIL_RE = /^[A-Za-z0-9._%+'-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/;

const SENDER_WORDING = {
  'name-error': 'Please add your full name.',
  'attending-question': 'Will you be joining us?',
  'attending-error': 'Please let us know if you can come.',
  'dietary-question': 'If you have any extra dietary requirements on top of this, please tell us below.',
};

document.addEventListener('DOMContentLoaded', () => {
  const byId = (id) => document.getElementById(id);
  const form = byId('rsvp-form');
  const email = byId('email');
  const people = byId('people');
  const addButton = byId('add-person');
  const review = byId('rsvp-review');
  const sendButton = byId('rsvp-send');
  const formError = byId('form-error');
  let peopleCreated = 0;

  addPerson();

  addButton.addEventListener('click', () => part(addPerson(), 'name').focus());
  email.addEventListener('input', () => toggleError(email, byId('email-error'), false));
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const firstProblem = showProblems();
    if (firstProblem) firstProblem.focus();
    else showReview();
  });
  byId('review-back').addEventListener('click', () => showForm(email));
  sendButton.addEventListener('click', sendReply);

  // ---- People on the form ----

  function addPerson() {
    const card = byId('person-template').content.firstElementChild.cloneNode(true);
    const isSender = people.children.length === 0;
    people.append(card);
    connectFields(card);
    if (isSender) makeSender(card);
    updatePeople();
    return card;
  }

  function connectFields(card) {
    peopleCreated += 1;
    const name = part(card, 'name');
    const nameError = part(card, 'name-error');
    nameError.id = `name-error-${peopleCreated}`;
    name.setAttribute('aria-describedby', nameError.id);
    name.addEventListener('input', () => toggleError(name, nameError, false));

    attendingRadios(card).forEach((radio) => {
      radio.name = `attending-${peopleCreated}`; // each person needs their own radio group
      radio.addEventListener('change', () => {
        part(card, 'meal').hidden = attendingOf(card) === 'no';
        part(card, 'attending-error').hidden = true;
      });
    });
    part(card, 'remove').addEventListener('click', () => removePerson(card));
  }

  function makeSender(card) {
    Object.entries(SENDER_WORDING).forEach(([name, text]) => { part(card, name).textContent = text; });
    part(card, 'name').autocomplete = 'name';
    part(card, 'remove').remove();
    part(card, 'child-option').hidden = true;
  }

  function removePerson(card) {
    const previous = card.previousElementSibling;
    card.remove();
    updatePeople();
    part(previous, 'name').focus();
  }

  function updatePeople() {
    [...people.children].forEach((card, i) => {
      const title = i === 0 ? 'You' : `Person ${i + 1}`;
      card.querySelector('.person__title').textContent = title;
      if (i > 0) part(card, 'remove').setAttribute('aria-label', `Remove ${title.toLowerCase()}`);
    });
    const isFull = people.children.length >= MAX_PEOPLE;
    addButton.hidden = isFull;
    byId('people-limit').hidden = !isFull;
  }

  function readPerson(card) {
    const attending = attendingOf(card);
    const isAttending = attending === 'yes';
    return {
      name: part(card, 'name').value.trim().replace(/\s+/g, ' '),
      attending,
      child: isAttending && part(card, 'child').checked,
      allergy: isAttending ? part(card, 'dietary').value.trim() : '',
    };
  }

  function readReply() {
    return {
      email: email.value.trim(),
      guests: [...people.children].map(readPerson),
      website: byId('website').value, // honeypot
    };
  }

  // ---- Checking answers ----

  /** Shows a message beside every answer that needs fixing, and returns the first such field. */
  function showProblems() {
    const problems = [];
    if (toggleError(email, byId('email-error'), !EMAIL_RE.test(email.value.trim()))) problems.push(email);
    [...people.children].forEach((card) => {
      const person = readPerson(card);
      const name = part(card, 'name');
      if (toggleError(name, part(card, 'name-error'), person.name.length < 2)) problems.push(name);
      part(card, 'attending-error').hidden = Boolean(person.attending);
      if (!person.attending) problems.push(attendingRadios(card)[0]);
    });
    return problems[0];
  }

  function toggleError(field, message, isWrong) {
    message.hidden = !isWrong;
    field.setAttribute('aria-invalid', String(isWrong));
    return isWrong;
  }

  // ---- Review step ----

  function showReview() {
    const reply = readReply();
    byId('review-list').replaceChildren(...reply.guests.map(reviewItem));
    byId('review-email').textContent = reply.email;
    formError.hidden = true;
    form.hidden = true;
    review.hidden = false;
    byId('review-title').focus({ preventScroll: true });
    byId('rsvp').scrollIntoView();
  }

  function reviewItem(person, index) {
    const item = document.createElement('li');
    item.className = 'review__person';
    const edit = textElement('button', 'Edit', 'link-btn');
    edit.type = 'button';
    edit.setAttribute('aria-label', `Edit ${person.name}`);
    edit.addEventListener('click', () => showForm(part(people.children[index], 'name')));
    item.append(textElement('h4', person.name, 'review__name'), edit);
    item.append(...reviewLines(person).map((line) => textElement('p', line)));
    return item;
  }

  function reviewLines(person) {
    if (person.attending === 'no') return ['Regretfully declines'];
    return [
      'Joyfully accepts',
      ...(person.child ? ["Child's meal"] : []),
      `Extra dietary requirements: ${person.allergy || 'none'}`,
    ];
  }

  function showForm(fieldToFocus) {
    review.hidden = true;
    form.hidden = false;
    fieldToFocus.focus();
  }

  // ---- Sending ----

  async function sendReply() {
    const reply = readReply();
    // A filled honeypot means a bot: pretend it worked, send nothing.
    if (reply.website) {
      showThanks(reply);
      return;
    }

    setSending(true);
    try {
      await postReply(reply);
      showThanks(reply);
    } catch (err) {
      console.error(err);
      showSendError(err);
    } finally {
      setSending(false);
    }
  }

  async function postReply(reply) {
    if (RSVP_ENDPOINT.startsWith('PASTE_')) throw new Error('The RSVP form is not connected yet (see README, step 3).');
    // text/plain keeps this a "simple" request, so Apps Script needs no CORS preflight.
    const res = await fetch(RSVP_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(reply),
    });
    const result = await res.json();
    if (!result.ok) throw new Error(result.error || 'Something went wrong.');
  }

  /** Locks the review step while sending, so the reply can't change or be sent twice. */
  function setSending(isSending) {
    review.querySelectorAll('button').forEach((button) => { button.disabled = isSending; });
    sendButton.textContent = isSending ? 'Sending…' : 'Send reply';
    if (isSending) formError.hidden = true;
  }

  function showSendError(err) {
    formError.textContent = err.message === 'busy'
      ? "We've had a lot of replies just now. Please try again in an hour."
      : "Sorry, we couldn't send your reply. Please try again, or email us if it keeps happening.";
    formError.hidden = false;
  }

  function showThanks(reply) {
    const isAnyoneComing = reply.guests.some((person) => person.attending === 'yes');
    const first = reply.guests[0].name.split(' ')[0];
    byId('thanks-title').textContent = `Thank you, ${first}${isAnyoneComing ? '!' : ''}`;
    byId('thanks-body').textContent = isAnyoneComing
      ? "We can't wait to celebrate with you. We've emailed you a confirmation. Here's how to get there and where to stay."
      : "We're sorry you can't make it, and we'll be thinking of you on the day. We've emailed you a confirmation.";
    byId('thanks-travel').hidden = !isAnyoneComing;
    review.hidden = true;

    const thanks = byId('rsvp-thanks');
    thanks.hidden = false;
    thanks.focus({ preventScroll: true });
    thanks.scrollIntoView({ block: 'center' });
    if (isAnyoneComing) setTimeout(scrollToTravel, 1600);
  }

  function scrollToTravel() {
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    byId('travel').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  }
});

// ---- Small helpers ----

function part(card, name) {
  return card.querySelector(`[data-part="${name}"]`);
}

function attendingRadios(card) {
  return [...card.querySelectorAll('[data-part="attending"]')];
}

function attendingOf(card) {
  const chosen = attendingRadios(card).find((radio) => radio.checked);
  return chosen ? chosen.value : '';
}

/** textContent, never innerHTML: names and requirements are whatever the guest typed. */
function textElement(tag, text, className = '') {
  const element = document.createElement(tag);
  element.textContent = text;
  element.className = className;
  return element;
}
