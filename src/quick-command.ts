import { Modal } from 'obsidian';
import type YHWH from './main';
import { validLetterName, words } from './core';
import { button, runConsoleCommand } from './views';

export class QuickCommand extends Modal {
  private field?: HTMLInputElement;

  constructor(private plugin: YHWH, private closed: () => void) {
    super(plugin.app);
    this.containerEl.addClass('yhwh-quick-command-layer');
    this.modalEl.addClass('yhwh-quick-command');
  }

  onOpen() { this.renderPrompt(); }
  onClose() { this.contentEl.empty(); this.closed(); }
  focusPrompt() { this.field?.focus(); }

  private renderPrompt(source = '') {
    this.setTitle('Initial command');
    const el = this.contentEl;
    el.empty();
    const form = el.createEl('form', { cls: 'yhwh-quick-line' });
    form.createSpan({ text: '$', attr: { 'aria-hidden': 'true' } });
    const field = this.field = form.createEl('input', { type: 'text', value: source, attr: {
      'aria-label': 'Command', placeholder: 'Alias or command', autocomplete: 'off',
      autocapitalize: 'off', spellcheck: 'false', enterkeyhint: 'go', required: '',
    } });
    const run = form.createEl('button', { text: 'Run', type: 'submit', cls: 'mod-cta' });
    const output = el.createEl('pre', { cls: 'yhwh-quick-output', attr: { role: 'status' } });
    output.hidden = true;
    const tools = el.createDiv('yhwh-quick-actions');
    button(tools, 'Letters', 'Letters', () => this.renderLetters(field.value));
    button(tools, 'Save this folder', 'Save this folder', () => {
      this.renderLetter(field.value, undefined, 'cd ' + JSON.stringify('/' + this.plugin.folder));
    });
    form.onsubmit = async event => {
      event.preventDefault();
      const command = field.value.trim();
      if (!command || run.disabled) return;
      run.disabled = true;
      output.removeClass('yhwh-errors');
      const results: string[] = [];
      try {
        await runConsoleCommand(this.plugin, command, { write: text => results.push(text), clear: () => { results.length = 0; } });
        if (!form.isConnected) return;
        if (!results.length) { this.close(); return; }
        field.value = '';
        output.hidden = false;
        output.setText(results.join('\n'));
      } catch (error) {
        output.hidden = false;
        output.addClass('yhwh-errors');
        output.setText((error as Error).message);
      } finally {
        run.disabled = false;
        field.focus();
      }
    };
    this.focusPrompt();
  }

  private renderLetters(draft: string) {
    this.field = undefined;
    this.setTitle('Letters');
    const el = this.contentEl;
    el.empty();
    const tools = el.createDiv('yhwh-quick-actions');
    button(tools, 'Back', 'Back to Initial command', () => this.renderPrompt(draft));
    const add = button(tools, 'New Letter', 'New Letter', () => this.renderLetter(draft));
    const aliases = el.createDiv('yhwh-quick-letters');
    for (const [name, source] of Object.entries(this.plugin.settings.commandAliases).sort(([a], [b]) => a.localeCompare(b))) {
      button(aliases, name + ' · ' + source, 'Edit ' + name, () => this.renderLetter(draft, name, source));
    }
    add.focus();
  }

  private renderLetter(draft: string, original?: string, source = '') {
    this.setTitle(original ? 'Edit Letter' : 'New Letter');
    const el = this.contentEl;
    el.empty();
    const form = el.createEl('form', { cls: 'yhwh-quick-letter' });
    const name = this.field = form.createEl('label', { text: 'Letter name' }).createEl('input', {
      type: 'text', value: original || '', attr: { autocomplete: 'off', autocapitalize: 'off', required: '' },
    });
    const action = form.createEl('label', { text: 'Command' }).createEl('input', {
      type: 'text', value: source, attr: { autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', required: '' },
    });
    const tools = form.createDiv('yhwh-quick-actions');
    const save = tools.createEl('button', { type: 'submit', text: 'Save Letter', cls: 'mod-cta' });
    button(tools, 'Back', 'Back to Letters', () => this.renderLetters(draft)).type = 'button';
    const error = form.createEl('p', { cls: 'yhwh-errors', attr: { role: 'alert' } });
    const update = async (makeAliases: () => Record<string, string>) => {
      if (save.disabled) return;
      save.disabled = true;
      const previous = this.plugin.settings.commandAliases;
      let aliases = previous;
      try {
        aliases = makeAliases();
        this.plugin.settings.commandAliases = aliases;
        await this.plugin.save();
        if (form.isConnected) this.renderPrompt(draft);
      } catch (failure) {
        if (this.plugin.settings.commandAliases === aliases) this.plugin.settings.commandAliases = previous;
        error.setText((failure as Error).message);
      } finally {
        save.disabled = false;
      }
    };
    if (original) {
      button(tools, 'Remove Letter', 'Remove Letter', () => update(() => {
        const aliases = { ...this.plugin.settings.commandAliases };
        delete aliases[original];
        return aliases;
      })).type = 'button';
    }
    form.onsubmit = event => {
      event.preventDefault();
      return update(() => {
        const letter = name.value.trim(), command = action.value.trim();
        if (!validLetterName(letter)) throw new Error('Use one, two or three letters.');
        if (!words(command).length) throw new Error('Enter a vault command.');
        const aliases = { ...this.plugin.settings.commandAliases };
        if (letter !== original && Object.hasOwn(aliases, letter)) throw new Error('That Letter already exists. Choose it from the Letters list to edit it.');
        if (original) delete aliases[original];
        aliases[letter] = command;
        return aliases;
      });
    };
    this.focusPrompt();
  }
}
