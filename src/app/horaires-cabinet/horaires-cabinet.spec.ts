import { ComponentFixture, TestBed } from '@angular/core/testing';

import { HorairesCabinet } from './horaires-cabinet';

describe('HorairesCabinet', () => {
  let component: HorairesCabinet;
  let fixture: ComponentFixture<HorairesCabinet>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HorairesCabinet],
    }).compileComponents();

    fixture = TestBed.createComponent(HorairesCabinet);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
