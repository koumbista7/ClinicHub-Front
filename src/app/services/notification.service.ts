import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, distinctUntilChanged, map, tap } from 'rxjs';

export type NotificationEvent =
  | 'APPOINTMENT_PENDING'
  | 'APPOINTMENT_CONFIRMED'
  | 'APPOINTMENT_CHANGED'
  | 'APPOINTMENT_CANCELLED'
  | 'APPOINTMENT_REMINDER'
  | 'PRESCRIPTION_AVAILABLE'
  | 'EXAM_RESULT_AVAILABLE'
  | 'INVOICE_PENDING'
  | 'ACCOUNT_CREATED'
  | 'PASSWORD_RESET'
  | 'DELIVERY_FAILURE';

export interface NotificationItem {
  _id: string;
  event: NotificationEvent;
  title: string;
  message: string;
  readAt: string | null;
  createdAt: string;
}

export interface NotificationPreferences {
  enabledEvents: NotificationEvent[];
  availableEvents: NotificationEvent[];
  reminderOffsetsHours: number[];
  inAppEnabled: boolean;
  emailEnabled: boolean;
  smsConsentAt: string | null;
}

export interface NotificationPreferenceUpdate {
  enabledEvents: NotificationEvent[];
  reminderOffsetsHours: number[];
  inAppEnabled: boolean;
  emailEnabled: boolean;
}

export interface NotificationDeliveryRecord {
  _id: string;
  channel: 'IN_APP' | 'EMAIL';
  status: 'PENDING' | 'SENDING' | 'RETRY' | 'SENT' | 'FAILED' | 'CANCELLED';
  attempts: number;
  sentAt: string | null;
  createdAt: string;
  notificationId: {
    event: NotificationEvent;
    title: string;
    message: string;
    createdAt: string;
  } | null;
}

@Injectable({ providedIn: 'root' })
export class NotificationService {
  private readonly baseUrl = 'http://localhost:3000/api/notifications';
  private readonly notificationsSubject = new BehaviorSubject<NotificationItem[]>([]);

  readonly notifications$ = this.notificationsSubject.asObservable();
  readonly unreadCount$: Observable<number> = this.notifications$.pipe(
    map((notifications) => notifications.filter((notification) => !notification.readAt).length),
    distinctUntilChanged(),
  );

  constructor(private readonly http: HttpClient) {}

  loadNotifications(): Observable<NotificationItem[]> {
    return this.http
      .get<NotificationItem[]>(this.baseUrl)
      .pipe(tap((notifications) => this.notificationsSubject.next(notifications)));
  }

  markRead(id: string): Observable<NotificationItem> {
    return this.http
      .patch<NotificationItem>(`${this.baseUrl}/${id}/read`, {})
      .pipe(tap((updated) => {
        this.notificationsSubject.next(
          this.notificationsSubject.getValue().map((notification) =>
            notification._id === id ? updated : notification,
          ),
        );
      }));
  }

  markAllRead(): Observable<{ modifiedCount: number }> {
    return this.http
      .patch<{ modifiedCount: number }>(`${this.baseUrl}/read-all`, {})
      .pipe(tap(() => {
        const now = new Date().toISOString();
        this.notificationsSubject.next(
          this.notificationsSubject.getValue().map((notification) => ({
            ...notification,
            readAt: notification.readAt ?? now,
          })),
        );
      }));
  }

  getPreferences(): Observable<NotificationPreferences> {
    return this.http.get<NotificationPreferences>(`${this.baseUrl}/preferences`);
  }

  updatePreferences(
    preferences: NotificationPreferenceUpdate,
  ): Observable<NotificationPreferences> {
    return this.http.patch<NotificationPreferences>(
      `${this.baseUrl}/preferences`,
      preferences,
    );
  }

  getDeliveryHistory(): Observable<NotificationDeliveryRecord[]> {
    return this.http.get<NotificationDeliveryRecord[]>(`${this.baseUrl}/history`);
  }
}
