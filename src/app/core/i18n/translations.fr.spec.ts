import { FR } from './translations.fr';

const slots = (text: string): string[] => (text.match(/\{\w+\}/g) ?? []).sort();

describe('French dictionary', () => {
  it('has a non-empty translation for every entry', () => {
    const empty = Object.entries(FR).filter(([, french]) => !french.trim()).map(([english]) => english);
    expect(empty).toEqual([]);
  });

  it('keeps every {0}/{name} slot of the English text, so no value is lost in translation', () => {
    const broken = Object.entries(FR)
      .filter(([english, french]) => slots(english).join() !== slots(french).join())
      .map(([english]) => english);
    expect(broken).toEqual([]);
  });

  it('leaves no entry that only repeats the English text, except names that read the same', () => {
    const same = Object.entries(FR)
      .filter(([english, french]) => english === french)
      .map(([english]) => english);
    // Words that are the same in both languages.
    expect(same.filter((text) => !['Transport', 'Euro', 'Freelance', 'Notifications', 'Budget', 'Date', 'Message', 'Note', 'Description', 'Total', 'Source', 'Menu', 'Notes', 'Transactions', 'Chat', 'Suggestions', '{0} transaction', '{0} transactions'].includes(text))).toEqual([]);
  });
});
