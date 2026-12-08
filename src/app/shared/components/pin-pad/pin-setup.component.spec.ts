import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ModalController } from '@ionic/angular/standalone';

import { AppLockService } from '../../../core/security/app-lock.service';
import { PinSetupComponent } from './pin-setup.component';

describe('PinSetupComponent', () => {
  let fixture: ComponentFixture<PinSetupComponent>;
  let component: PinSetupComponent;
  const modal = { dismiss: jasmine.createSpy('dismiss').and.resolveTo(true) };

  beforeEach(async () => {
    modal.dismiss.calls.reset();
    await TestBed.configureTestingModule({
      imports: [PinSetupComponent],
      providers: [
        { provide: ModalController, useValue: modal },
        { provide: AppLockService, useValue: { verifyPin: (pin: string) => pin === '2580' } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(PinSetupComponent);
    component = fixture.componentInstance;
  });

  it('asks for the PIN twice and rejects easy codes', () => {
    component.mode = 'set';
    fixture.detectChanges();
    component.onComplete('1111');
    expect(component.error).toContain('too easy');
    component.onComplete('3691');
    expect(component.step).toBe('confirm');
    component.onComplete('3690');
    expect(component.error).toContain("didn't match");
    component.onComplete('3691');
    component.onComplete('3691');
    expect(modal.dismiss).toHaveBeenCalledWith('3691', 'done');
  });

  it('checks the current PIN before turning the lock off', () => {
    component.mode = 'verify';
    fixture.detectChanges();
    component.onComplete('0000');
    expect(component.error).toContain('not correct');
    component.onComplete('2580');
    expect(modal.dismiss).toHaveBeenCalledWith('verified', 'done');
  });
});
