import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { RouterTestingModule } from '@angular/router/testing';
import { DashboardTabsComponent } from './dashboard-tabs.component';

describe('DashboardTabsComponent', () => {
  let fixture: ComponentFixture<DashboardTabsComponent>;
  let component: DashboardTabsComponent;
  let url = '/home';

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [DashboardTabsComponent, RouterTestingModule] });
    const router = TestBed.inject(Router);
    spyOnProperty(router, 'url', 'get').and.callFake(() => url);
    fixture = TestBed.createComponent(DashboardTabsComponent);
    component = fixture.componentInstance;
  });

  it('has Home, Expenses, Savings, Budget and Profile tabs (no Chat tab)', () => {
    expect(component.tabs.map((tab) => tab.label)).toEqual(['Home', 'Expenses', 'Savings', 'Budget', 'Profile']);
  });

  it('shows the floating chat button on tab pages but not on the chat page', () => {
    url = '/expenses';
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.chat-fab')).toBeTruthy();
    url = '/chat';
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.chat-fab')).toBeNull();
  });

  it('opens the chat from the floating button', () => {
    const navigate = spyOn(TestBed.inject(Router), 'navigateByUrl').and.resolveTo(true);
    component.openChat();
    expect(navigate).toHaveBeenCalledWith('/chat');
  });
});
