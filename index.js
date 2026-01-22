/*!
 * AnderShell - Just a small CSS demo
 *
 * Copyright (c) 2011-2018, Anders Evenrud <andersevenrud@gmail.com>
 * All rights reserved.
 *
 * Redistribution and use in source and binary forms, with or without
 * modification, are permitted provided that the following conditions are met:
 *
 * 1. Redistributions of source code must retain the above copyright notice, this
 *    list of conditions and the following disclaimer.
 * 2. Redistributions in binary form must reproduce the above copyright notice,
 *    this list of conditions and the following disclaimer in the documentation
 *    and/or other materials provided with the distribution.
 *
 * THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND
 * ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED
 * WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
 * DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT OWNER OR CONTRIBUTORS BE LIABLE FOR
 * ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES
 * (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES;
 * LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND
 * ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT
 * (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS
 * SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
 */
import './src/styles.scss';

const createOptions = opts => Object.assign({}, {
  banner: 'Hello World',
  prompt: () => '$ > ',
  tickrate: 1000 / 60,
  buflen: 8,
  commands: {}
}, opts || {});

// Creates our textarea element
const createElement = root => {
  const el = document.createElement('textarea');
  el.contentEditable = true;
  el.spellcheck = false;
  el.value = '';

  root.appendChild(el);

  return el;
};

// Keys that must be ignored

// Sets text selection range
const setSelectionRange = input => {
  // If user is selecting text, do not override
  if (input.selectionStart !== input.selectionEnd) {
    return;
  }

  const length = input.value.length;

  if (input.setSelectionRange) {
    input.focus();
    input.setSelectionRange(length, length);
  } else if (input.createTextRange) {
    const range = input.createTextRange();
    range.collapse(true);
    range.moveEnd('character', length);
    range.moveStart('character', length);
    range.select();
  }
};


// Gets the font size of an element
const getFontSize = element => parseInt(window.getComputedStyle(element)
  .getPropertyValue('font-size'), 10);

// Creates the rendering loop
const renderer = (tickrate, onrender) => {
  let lastTick = 0;

  const tick = (time) => {
    const now = performance.now();
    const delta = now - lastTick;

    if (delta > tickrate) {
      lastTick = now - (delta % tickrate);

      onrender();
    }

    window.requestAnimationFrame(tick);
  };

  return tick;
};

// Pronts buffer onto the textarea
const printer = ($element, buflen) => buffer => {
  if (buffer.length > 0) {
    const len = Math.min(buflen, buffer.length);
    const val = buffer.splice(0, len);

    $element.value += val.join('');

    setSelectionRange($element);
    $element.scrollTop = $element.scrollHeight;

    return true;
  }

  return false;
};

// Parses input
const parser = onparsed => str => {
  if (str.length) {
    const args = str.split(' ').map(s => s.trim());
    const cmd = args.splice(0, 1)[0];
    console.debug(cmd, args);
    onparsed(cmd, ...args);
  }
};

// Command executor
const executor = commands => (cmd, ...args) => cb => {
  try {
    commands[cmd]
      ? cb(commands[cmd](...args) + '\n')
      : cb(`No such command '${cmd}'\n`);
  } catch (e) {
    console.warn(e);
    cb(`Exception: ${e}\n`);
  }
};

// Handle keyboard events
const keyboard = (parse) => {
  let input = [];
  const keys = {8: 'backspace', 13: 'enter'};
  const ignoreKey = (code, ev) => {
    // Allow selection + copy shortcuts
    if (ev.ctrlKey || ev.metaKey) {
      return false;
    }
    return code >= 33 && code <= 40;
  };

  const key = ev => keys[ev.which || ev.keyCode];

  return {
    keypress: (ev) => {
      if (key(ev) === 'enter') {
        const str = input.join('').trim();
        parse(str);
        input = [];
      } else if (key(ev) !== 'backspace') {
        input.push(String.fromCharCode(ev.which || ev.keyCode));
      }
    },

    keydown: (ev) => {
      if (key(ev) === 'backspace') {
        if (input.length > 0) {
          input.pop();
        } else {
          ev.preventDefault();
        }
      } else if (ignoreKey(ev.keyCode, ev)) {
        ev.preventDefault();
      }
    }
  };
};

// Creates the terminal
export const terminal = (opts) => {
  let buffer = []; // What will be output to display
  let busy = false; // If we cannot type at the moment

  const {prompt, banner, commands, buflen, tickrate} = createOptions(opts);
  const $root = document.querySelector('#terminal');
  const $element = createElement($root);
  const fontSize = getFontSize($element);
  const width = $element.offsetWidth;
  const cwidth = Math.round((width / fontSize) * 1.9); // FIXME: Should be calculated via canvas

  const output = (output, center) => {
    let lines = output.split(/\n/);
    if (center) {
      lines = lines.map(line => line.length > 0
        ? line.padStart(line.length + ((cwidth / 2) - (line.length / 2)), ' ')
        : line);
    }

    const append = lines.join('\n') + '\n' + prompt();
    buffer = buffer.concat(append.split(''));
  };

  const print = printer($element, buflen);
  const execute = executor(commands);
  const onrender = () => (busy = print(buffer));
  const onparsed = (cmd, ...args) => execute(cmd, ...args)(output);
  const render = renderer(tickrate, onrender);
  const parse = parser(onparsed);
  const focus = () => setTimeout(() => $element.focus(), 1);
  const kbd = keyboard(parse);
  const clear = () => ($element.value = '');
  const input = ev => busy
    ? ev.preventDefault()
    : kbd[ev.type](ev);

  $element.addEventListener('focus', () => setSelectionRange($element));
  $element.addEventListener('blur', focus);
  $element.addEventListener('keypress', input);
  $element.addEventListener('keydown', input);
  window.addEventListener('focus', focus);
  $root.addEventListener('click', focus);
  $root.appendChild($element);

  render();
  output(banner, true);
  focus();

  return {focus, parse, clear, print: output};
};


// Banner text
const banner = `
Copyright (C) 2026 Mercenary Labs 

...........................................................................................

@@@@@@@@@@   @@@@@@@@  @@@@@@@    @@@@@@@  @@@@@@@@  @@@  @@@   @@@@@@   @@@@@@@   @@@ @@@  
@@@@@@@@@@@  @@@@@@@@  @@@@@@@@  @@@@@@@@  @@@@@@@@  @@@@ @@@  @@@@@@@@  @@@@@@@@  @@@ @@@  
@@! @@! @@!  @@!       @@!  @@@  !@@       @@!       @@!@!@@@  @@!  @@@  @@!  @@@  @@! !@@  
!@! !@! !@!  !@!       !@!  @!@  !@!       !@!       !@!!@!@!  !@!  @!@  !@!  @!@  !@! @!!  
@!! !!@ @!@  @!!!:!    @!@!!@!   !@!       @!!!:!    @!@ !!@!  @!@!@!@!  @!@!!@!    !@!@!   
!@!   ! !@!  !!!!!:    !!@!@!    !!!       !!!!!:    !@!  !!!  !!!@!!!!  !!@!@!      @!!!   
!!:     !!:  !!:       !!: :!!   :!!       !!:       !!:  !!!  !!:  !!!  !!: :!!     !!:    
:!:     :!:  :!:       :!:  !:!  :!:       :!:       :!:  !:!  :!:  !:!  :!:  !:!    :!:    
:::     ::    :: ::::  ::   :::   ::: :::   :: ::::   ::   ::  ::   :::  ::   :::     ::    
 :      :    : :: ::    :   : :   :: :: :  : :: ::   ::    :    :   : :   :   : :     :     

...........................................................................................
NEXT GEN INTERNET MAPPING AND CYBER INTELLIGENCE
-------------------------------------------------------------------------------------------

Type 'help' for a list of available commands.
`;

// Help text
const helpText = `
Available commands:

help - This output
why - Why we scan the internet and what we collect
app - Enter the app
clear - Clears the display
ls - Lists files
cd <dir> - Enters directory
cat <filename> - Lists file contents
contact [key] - Shows contact info or opens link (email, twitter, github)
`;

// Contact info
const contactInfo = {
  email: 'hi@mercenary.sh',
};

const contactList = Object.keys(contactInfo)
  .map(key => `${key} - ${contactInfo[key]}`)
  .join('\n');

const contactText = `
Mercenary Labs (mercenary.sh)

${contactList}

Example. Use 'contact email' to open the links.
`;

const openContact = key => window.open(
  key === 'email' ? `mailto:${contactInfo[key]}` : contactInfo[key]
);

// File browser
const browser = (function() {
  let current = '/';
  const tree = [
    { location: '/', filename: 'documents', type: 'directory' },
    { location: '/', filename: 'ABOUT.TXT', type: 'file', content: `Mercenary Labs provides a next-gen internet-scale
vulnerability intelligence platform.
` },
    { location: '/', filename: '.cache', type: 'directory' },
  { location: '/', filename: 'FILES.TXT', type: 'file', content:
`Welcome.

Nothing here is what it seems.
Some files are not meant to be obvious.
`
  },

  // Documents
  { location: '/documents', filename: 'MISSION.BRIEF', type: 'file', content:
`Objective:
Enumerate exposed services.
Analyze artifacts.
Recover sensitive identifiers.

Hint: Humans log everything.
`
  },

  // Logs
  { location: '/logs', filename: 'access.log', type: 'file', content:
`2026-01-21 22:14 GET /documents/MISSION.BRIEF
2026-01-21 22:16 GET /logs/error.log
2026-01-21 22:18 GET /favicon.ico
2026-01-21 22:19 WARN suspicious string: nothing to see here
`
  },


  { location: '/.cache', filename: 'payload', type: 'file', content:
`MDExMDEwMDEgMDExMDAxMTAgMDAxMDAwMDAgMDExMTEwMDEgMDExMDExMTEgMDExMTAxMDEgMDAxMDAwMDAgMDExMDAxMTAgMDExMDExMTEgMDExMTAxMDEgMDExMDExMTAgMDExMDAxMDAgMDAxMDAwMDAgMDExMTAxMDAgMDExMDEwMDAgMDExMDEwMDEgMDExMTAwMTEgMDAxMDExMDAgMDAxMDAwMDAgMDExMTAxMTEgMDExMDAxMDEgMDAxMDAwMDAgMDExMTAxMTEgMDExMDAwMDEgMDExMDExMTAgMDExMDExMTAgMDExMDAwMDEgMDAxMDAwMDAgMDExMDEwMDAgMDExMDEwMDEgMDExMTAwMTAgMDExMDAxMDEgMDAxMDAwMDAgMDExMTEwMDEgMDExMDExMTEgMDExMTAxMDEgMDAxMDAwMDAgMDAxMDEwMDAgMDExMDEwMDAgMDExMDEwMDEgMDExMTAwMTAgMDExMDEwMDEgMDExMDExMTAgMDExMDAxMTEgMDEwMDAwMDAgMDExMDExMDEgMDExMDAxMDEgMDExMTAwMTAgMDExMDAwMTEgMDExMDAxMDEgMDExMDExMTAgMDExMDAwMDEgMDExMTAwMTAgMDExMTEwMDEgMDAxMDExMTAgMDExMTAwMTEgMDExMDEwMDAgMDAxMDEwMDE=`
  }
  ];

  const fix = str => str.trim().replace(/\/+/g, '/') || '/';

  const setCurrent = dir => {
    if (typeof dir !== 'undefined') {
      if (dir === '..') {
        const parts = current.split('/');
        parts.pop();
        current = fix(parts.join('/'));
      } else {
        const found = tree.filter(iter => iter.location === current)
          .find(iter => iter.filename === fix(dir));
        if (found) {
          current = fix(current + '/' + dir);
        } else {
          return `Directory '${dir}' not found in '${current}'`;
        }
      }
      return `Entered '${current}'`;
    }
    return current;
  };

  const ls = () => {
    const found = tree.filter(iter => iter.location === current);
    const fileCount = found.filter(iter => iter.type === 'file').length;
    const dirCount = found.filter(iter => iter.type === 'directory').length;
    const maxlen = Math.max(...found.map(iter => iter.filename).map(n => n.length), 0);
    const list = found.map(iter => `${iter.filename.padEnd(maxlen + 1, ' ')} <${iter.type}>`).join('\n');
    return `${list}\n\n${fileCount} file(s), ${dirCount} dir(s) in ${current}`;
  };

  const cat = filename => {
    const foundFile = tree.filter(iter => iter.location === current)
                          .find(iter => iter.filename === filename);
    return foundFile ? foundFile.content : `File '${filename}' not found in '${current}'`;
  };

  return {
    cwd: () => setCurrent(),
    cd: dir => setCurrent(fix(dir)),
    ls,
    cat
  };
})();

///////////////////////////////////////////////////////////////////////////////
// MAIN
///////////////////////////////////////////////////////////////////////////////

const load = () => {
  const t = terminal({
    prompt: () => `$ ${browser.cwd()} > `,
    banner,
    commands: {
      help: () => helpText,
      cwd: () => browser.cwd(),
      cd: dir => browser.cd(dir),
      ls: () => browser.ls(),
      cat: file => browser.cat(file),
      clear: () => t.clear(),
      contact: key => {
        if (key in contactInfo) {
          openContact(key);
          return `Opening ${key} - ${contactInfo[key]}`;
        }
        return contactText;
      },
      why: () => `
Mercenary Labs scans the internet to map infrastructure, vulnerabilities, 
and open services for cyber intelligence purposes. 
We collect publicly available data responsibly and aim to make the internet a safer place.
      `,
      /*docs: () => {
        window.open('https://github.com/andersevenrud/retro-css-shell-demo', '_blank');
        return 'Opening official documentation...';
      },*/
      app: () => `We are still working on the app. Keep an 👀 on this feature...`
    }
  });
};

document.addEventListener('DOMContentLoaded', load);
