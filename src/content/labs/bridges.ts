import { q } from '../helpers';
import { chat, fix, flow } from './helpers';
import type { TopicLab } from './types';

/** Labs for the bridge topics (src/content/levels/bridges.ts). */

export const bridgeLabA2: TopicLab = {
  chats: [
    chat('Sam', '🧑‍💻', 'Morning! How was your weekend?',
      ['It was great, thanks! I relaxed at home. And you?', 'Past of “to be” + a regular -ed verb + ask back. Perfect.'],
      ['It is great, thanks!', 'The weekend is over: use the past → It was great.'],
      ['It were great!', 'Weekend = it → was, not were.']),
    chat('Lucía', '👩‍💼', 'Were you at the office on Saturday?',
      ['No, I wasn’t. I was at home.', 'Short answer with was / wasn’t. Natural.'],
      ['No, I weren’t.', 'With I → wasn’t.'],
      ['No, I not was.', 'Negative: wasn’t (was not).']),
    chat('Ben', '👨‍🔧', 'Can you help me with the printer?',
      ['Sure, I can. What’s the problem?', '“Can” review: short answer + a question.'],
      ['Sure, I can to help.', 'No “to” after can.'],
      ['Sure, I cans.', '“can” never changes.']),
  ],
  fixes: [
    fix('I were at home yesterday.', 'were', 'was', ['am', 'is'], 'I → was.'),
    fix('We watch a movie last night.', 'watch', 'watched', ['watches', 'watching'], '“Last night” is the past: watched.'),
    fix('She work from home every day.', 'work', 'works', ['worked', 'working'], 'Present simple with she → works.'),
    fix('They was very tired.', 'was', 'were', ['is', 'be'], 'They → were.'),
  ],
  flow: flow('Monday morning check-in',
    '👋 Say good morning',
    '❓ Ask “How was your weekend?”',
    '🗣️ Answer with was + one thing you did',
    '🔁 Ask “And you?”',
    '💻 Start the week'),
  screen: {
    kind: 'chat',
    title: '#general — Monday',
    lines: [
      'Sam: Morning all! How was your weekend?',
      'Lucía: Great! I played tennis and relaxed.',
      'Tom: It was quiet. I fixed my bike.',
      'Ana: I worked on Saturday 😩 but Sunday was fun.',
    ],
    questions: [
      q('Who worked on Saturday?', ['Sam', 'Lucía', 'Tom', 'Ana'], 3),
      q('What did Tom do?', ['He played tennis', 'He fixed his bike', 'He worked', 'He cooked'], 1),
      q('How was Tom’s weekend?', ['Busy', 'Quiet', 'Terrible', 'Long'], 1),
    ],
  },
};

export const bridgeLabB1: TopicLab = {
  chats: [
    chat('Nora', '👩‍💼', 'Any update on the login bug?',
      ['Yes, I’ve fixed it! I’m going to test it after lunch.', 'Present perfect for “done” + going to for the plan.'],
      ['Yes, I have fixed it yesterday.', 'With “yesterday” use the past simple: I fixed it yesterday.'],
      ['Yes, I fix it.', 'It’s finished: I’ve fixed it.']),
    chat('Diego', '🧑‍💻', 'Have you sent the numbers to the client?',
      ['Not yet. I’ll send them in five minutes.', '“Not yet” + an offer with will.'],
      ['No, I didn’t sent them.', 'After didn’t, base verb: didn’t send.'],
      ['Yes, I have send them.', 'Use the participle: sent.']),
    chat('Ana', '👩‍🔬', 'Is the new server better?',
      ['Much better. It’s twice as fast as the old one.', 'A2 comparatives, nicely used.'],
      ['It’s more better.', 'Just “better”.'],
      ['It’s gooder than the old one.', 'good → better.']),
  ],
  fixes: [
    fix('I have finished it yesterday.', 'have', '', ['has', 'had'], 'With yesterday → past simple: I finished it yesterday.'),
    fix('She have sent the invoice.', 'have', 'has', ['is', 'had'], 'She → has.'),
    fix('Have you did the tests?', 'did', 'done', ['do', 'doing'], 'Have + participle: done.'),
    fix('This task is more harder than the last one.', 'more', '', ['most', 'very'], '“Harder” is already a comparative.'),
  ],
  flow: flow('Give a status update',
    '📋 Say what you’ve finished',
    '🚧 Say what you haven’t done yet',
    '🗓️ Say what you’re going to do next',
    '🙋 Ask if anyone needs help'),
  screen: {
    kind: 'dashboard',
    title: 'Sprint board — Friday',
    lines: [
      'DONE      Login bug (Diego) · API docs (Ana) · New server (Nora)',
      'DOING     Unit tests (Diego) — 70%',
      'TO DO     Payments feature — starts Monday',
      'Speed     New server 2x faster than old one',
    ],
    questions: [
      q('What has Diego finished?', ['Unit tests', 'Login bug', 'Payments', 'API docs'], 1),
      q('What hasn’t started yet?', ['Payments feature', 'Unit tests', 'Login bug', 'New server'], 0),
      q('How fast is the new server?', ['The same', 'Twice as fast', 'Slower', 'Ten times faster'], 1),
    ],
  },
};

export const bridgeLabB2: TopicLab = {
  chats: [
    chat('Ken', '🙋', 'Is my work saved if the browser crashes?',
      ['Yes, it’s saved every minute, so you won’t lose anything.', 'Present passive + a real consequence.'],
      ['Yes, it saves every minute by itself.', 'The work doesn’t save itself: it is saved.'],
      ['Yes, it is save every minute.', 'Passive needs the participle: saved.']),
    chat('Valeria', '👩‍💼', 'What would you do with more time?',
      ['If I had more time, I’d learn Go.', 'Second conditional: If + past, would.'],
      ['If I have more time, I would learn Go.', 'Imaginary situation → If I had.'],
      ['If I would have time, I learn Go.', '“Would” goes in the result, not after if.']),
    chat('Leo', '🧑‍💻', 'I’m not sure about this update. Any advice?',
      ['If I were you, I’d test it on staging first.', 'The classic advice structure.'],
      ['If I was you, I will test it.', 'Use “would” in the result: I’d test it.'],
      ['If I were you, I test it.', 'Result needs would: I’d test it.']),
  ],
  fixes: [
    fix('All messages is encrypted.', 'is', 'are', ['be', 'was'], 'Plural → are.'),
    fix('Your data is save automatically.', 'save', 'saved', ['saving', 'saves'], 'Passive: is + participle.'),
    fix('If you will click here, you’ll see the report.', 'will', '', ['would', 'can'], 'No “will” after if: If you click here, you’ll see it.'),
    fix('If I have more time, I would learn Go.', 'have', 'had', ['has', 'having'], 'Imaginary → If I had.'),
  ],
  flow: flow('Explain the app to a new user',
    '👋 Welcome the user',
    '💾 Explain that work is saved automatically',
    '🔒 Explain that messages are encrypted',
    '❓ Answer “What happens if…?”',
    '📨 Send a list of shortcuts'),
  screen: {
    kind: 'email',
    title: 'Welcome to NoteFlow',
    lines: [
      'Hi Ken,',
      'Your notes are saved in the cloud and encrypted on your device.',
      'If you share a note, your team will get a notification.',
      'If you need help, reply to this email. — Valeria',
    ],
    questions: [
      q('Where are the notes saved?', ['On paper', 'In the cloud', 'On a USB stick', 'Nowhere'], 1),
      q('What happens if Ken shares a note?', ['It is deleted', 'His team gets a notification', 'Nothing', 'It is printed'], 1),
      q('What should Ken do if he needs help?', ['Call Valeria', 'Reply to the email', 'Restart the app', 'Wait'], 1),
    ],
  },
};

export const bridgeLabC1: TopicLab = {
  chats: [
    chat('Claire', '👩‍💼', 'The client asked why the release is late. What should we say?',
      ['I’d suggest: “We have decided to postpone the release to resolve several issues.”', 'Hedged suggestion + formal verbs.'],
      ['Tell them: “It broke, we’ll look into it.”', 'Too direct and informal for a client.'],
      ['Say nothing, it’s fine.', 'Not professional at all.']),
    chat('Iván', '🧑‍💻', 'Is the cache the problem?',
      ['It seems that it might be. It might be worth checking the logs.', 'Two hedges: clear but careful.'],
      ['Obviously, everyone knows it’s the cache.', 'Absolutes (obviously, everyone) sound arrogant.'],
      ['The cache is always the problem.', 'Avoid “always” in arguments.']),
    chat('Mia', '👩‍🔬', 'Can you rewrite “Sorry for the delay” for the CEO?',
      ['“We apologize for the delay.”', 'Formal and polite.'],
      ['“Sorry sorry for the delay!!”', 'Too emotional for a CEO.'],
      ['“My bad for the delay.”', '“My bad” is slang.']),
  ],
  fixes: [
    fix('We will postpone off the release.', 'off', '', ['out', 'away'], '“Postpone” already means “put off”: no “off”.'),
    fix('It might be worth to check the logs.', 'to', '', ['for', 'of'], 'It might be worth checking…'),
    fix('We apologize of the inconvenience.', 'of', 'for', ['about', 'to'], 'Apologize FOR something.'),
    fix('The bug fixed last night.', 'fixed', 'was fixed', ['fixes', 'fixing'], 'Passive: was fixed.'),
  ],
  flow: flow('Turn a chat message into a client email',
    '📝 Read the chat message',
    '🎯 Find the key facts',
    '🧤 Soften direct statements',
    '🎩 Replace informal verbs with formal ones',
    '📤 Add a date and send'),
  screen: {
    kind: 'email',
    title: 'Release update',
    lines: [
      'Dear Ms Lee,',
      'We are aware of an issue affecting the login page.',
      'Our team is currently investigating the cause.',
      'We expect to resolve it by Friday and apologize for the inconvenience.',
    ],
    questions: [
      q('What is affected?', ['The payments page', 'The login page', 'The whole app', 'The email server'], 1),
      q('Which verb replaces “look into”?', ['resolve', 'investigate', 'expect', 'affect'], 1),
      q('When do they expect to resolve it?', ['Today', 'By Friday', 'Next month', 'They don’t know'], 1),
    ],
  },
};

export const bridgeLabC2: TopicLab = {
  chats: [
    chat('Priya', '👩‍💻', 'It’s 9 p.m. and nothing works…',
      ['Let’s call it a day and look at it with fresh eyes tomorrow.', 'Idiom + a sensible plan.'],
      ['Let’s call the day.', 'The idiom is “call it a day”.'],
      ['Let’s name it a day.', 'Idioms don’t change their words.']),
    chat('Leo', '🧑‍💼', 'Ballpark, how long will the fix take?',
      ['Roughly two days, but it’s a long shot.', 'Natural estimate + honest hedge.'],
      ['Exactly 47 hours and 12 minutes.', 'He asked for a rough figure.'],
      ['It’s a long shoot.', 'The idiom is “a long shot”.']),
    chat('Kim', '👩‍🏫', 'How should I write “back to square one” in the incident report?',
      ['“The initial approach has been abandoned.”', 'Same idea, report register.'],
      ['“We’re totally back to square one lol.”', 'Too informal for a report.'],
      ['“Back to the square number one.”', 'Idioms don’t change.']),
  ],
  fixes: [
    fix('Never have I see so many errors.', 'see', 'seen', ['saw', 'seeing'], 'Never have I + participle: seen.'),
    fix('Someone must has changed the schema.', 'has', 'have', ['had', 'having'], 'Modal + have + participle.'),
    fix('We need to do a decision today.', 'do', 'make', ['take', 'have'], 'Collocation: make a decision.'),
    fix('The test failed, so we’re back to square two.', 'two', 'one', ['zero', 'first'], 'The idiom is “back to square one”.'),
  ],
  flow: flow('Say one idea in three registers',
    '💬 Write it for the team chat',
    '🗣️ Say it in the meeting',
    '📄 Write it for the report',
    '🔍 Check each one fits its reader'),
  screen: {
    kind: 'chat',
    title: '#incident-2041',
    lines: [
      'Leo: Migration’s a bust. Back to square one 😩',
      'Priya: Must have been the schema change.',
      'Leo: Ballpark for a fix?',
      'Priya: Two days. Rollback is a long shot. Let’s call it a day.',
    ],
    questions: [
      q('What does Priya think caused the problem?', ['The network', 'The schema change', 'A new user', 'The rollback'], 1),
      q('How long will the fix take, roughly?', ['Two hours', 'Two days', 'Two weeks', 'Nobody knows'], 1),
      q('What does “a long shot” mean here?', ['Very likely', 'Not very likely', 'Very fast', 'Very expensive'], 1),
    ],
  },
};
