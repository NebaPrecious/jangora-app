import { ComponentFixture, TestBed } from '@angular/core/testing';

import { CurrencySwitchComponent } from './currency-switch.component';

describe('CurrencySwitchComponent', () => {
  let fixture: ComponentFixture<CurrencySwitchComponent>;
  let component: CurrencySwitchComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [CurrencySwitchComponent] }).compileComponents();
    fixture = TestBed.createComponent(CurrencySwitchComponent);
    component = fixture.componentInstance;
    component.currencies = ['XAF', 'EUR'];
    component.value = 'XAF';
    component.legend = 'Budget currency';
    fixture.detectChanges();
  });

  const radios = () => Array.from<HTMLInputElement>(fixture.nativeElement.querySelectorAll('input[type=radio]'));

  it('shows one native radio per currency inside a labelled group, with the current one checked', () => {
    expect(fixture.nativeElement.querySelector('fieldset legend').textContent).toContain('Budget currency');
    expect(radios().map((radio) => radio.value)).toEqual(['XAF', 'EUR']);
    expect(radios().map((radio) => radio.checked)).toEqual([true, false]);
  });

  it('gives every radio a label and a shared name', () => {
    expect(new Set(radios().map((radio) => radio.name)).size).toBe(1);
    radios().forEach((radio) => expect(fixture.nativeElement.querySelector(`label[for="${radio.id}"]`)).not.toBeNull());
  });

  it('emits the chosen currency', () => {
    const emitted: string[] = [];
    component.valueChange.subscribe((value) => emitted.push(value));

    radios()[1].click();

    expect(emitted).toEqual(['EUR']);
  });
});
