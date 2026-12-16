import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatTableModule } from '@angular/material/table';
import { MatChipsModule } from '@angular/material/chips';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { MatInputModule } from '@angular/material/input';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ReservationService } from '../../../core/services/reservation.service';
import { IReservationReadDto, ReservationStatus } from '../../../models/reservation.model';
import { extractErrorMessage } from '../../../core/utils/error-utils';

interface ResourceOption {
  id: string;
  name: string;
}

@Component({
  selector: 'app-admin-reservations',
  imports: [
    DatePipe,
    FormsModule,
    MatTableModule,
    MatChipsModule,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule,
    MatFormFieldModule,
    MatSelectModule,
    MatInputModule,
    MatAutocompleteModule,
    MatDatepickerModule,
    MatNativeDateModule
  ],
  templateUrl: './admin-reservations.html',
  styleUrl: './admin-reservations.scss',
})
export class AdminReservations implements OnInit {
  private reservationService = inject(ReservationService);
  private snackBar = inject(MatSnackBar);

  reservations = signal<IReservationReadDto[]>([]);
  loading = signal(true);
  errorMessage = signal<string | null>(null);

  statusFilter = signal<'all' | ReservationStatus>('all');
  resourceFilter = signal<string>('all');
  userFilter = signal<string>('all');
  dateFromFilter = signal<Date | null>(null);
  dateToFilter = signal<Date | null>(null);

  resourceSearch = signal<string>('');
  userSearch = signal<string>('');

  displayedColumns = ['resource', 'user', 'time', 'status', 'actions'];

  resourceOptions = computed<ResourceOption[]>(() => {
    const map = new Map<string, string>();
    for (const r of this.reservations()) {
      if (r.resourceId && r.resourceName) {
        map.set(r.resourceId, r.resourceName);
      }
    }
    return [...map.entries()]
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name));
  });

  filteredResourceOptions = computed<ResourceOption[]>(() => {
    const query = this.resourceSearch().trim().toLowerCase();
    if (!query) return this.resourceOptions();
    return this.resourceOptions().filter(r =>
      r.name.toLowerCase().includes(query)
    );
  });

  userOptions = computed<string[]>(() => {
    const emails = this.reservations()
      .map(r => r.userEmail)
      .filter((email): email is string => Boolean(email));
    return [...new Set(emails)].sort((a, b) => a.localeCompare(b));
  });

  filteredUserOptions = computed<string[]>(() => {
    const query = this.userSearch().trim().toLowerCase();
    if (!query) return this.userOptions();
    return this.userOptions().filter(email =>
      email.toLowerCase().includes(query)
    );
  });

  filteredReservations = computed<IReservationReadDto[]>(() => {
    const status = this.statusFilter();
    const resourceId = this.resourceFilter();
    const userEmail = this.userFilter();
    const from = this.dateFromFilter();
    const to = this.dateToFilter();

    const fromStart = from
      ? new Date(from.getFullYear(), from.getMonth(), from.getDate(), 0, 0, 0, 0)
      : null;

    const toEnd = to
      ? new Date(to.getFullYear(), to.getMonth(), to.getDate(), 23, 59, 59, 999)
      : null;

    return this.reservations().filter(r => {
      if (status !== 'all' && r.status !== status) return false;
      if (resourceId !== 'all' && r.resourceId !== resourceId) return false;
      if (userEmail !== 'all' && r.userEmail !== userEmail) return false;

      const start = new Date(r.startTime);
      if (fromStart && start < fromStart) return false;
      if (toEnd && start > toEnd) return false;

      return true;
    });
  });

  hasActiveFilters = computed(() =>
    this.statusFilter() !== 'all' ||
    this.resourceFilter() !== 'all' ||
    this.userFilter() !== 'all' ||
    this.dateFromFilter() !== null ||
    this.dateToFilter() !== null
  );

  ngOnInit(): void {
    this.loadReservations();
  }

  loadReservations(): void {
    this.loading.set(true);
    this.reservationService.getAll().subscribe({
      next: (data) => {
        this.reservations.set(data);
        this.loading.set(false);
      },
      error: () => {
        this.errorMessage.set('Failed to load reservations.');
        this.loading.set(false);
      }
    });
  }

  displayResource = (option: ResourceOption | string | null): string => {
    if (!option || option === 'all') return '';
    return typeof option === 'string' ? option : option.name;
  };

  onResourceSearchChange(value: string): void {
    this.resourceSearch.set(value);
    if (!value.trim()) {
      this.resourceFilter.set('all');
    }
  }

  onResourceSelected(option: ResourceOption | 'all'): void {
    if (option === 'all') {
      this.resourceFilter.set('all');
      this.resourceSearch.set('');
    } else {
      this.resourceFilter.set(option.id);
      this.resourceSearch.set(option.name);
    }
  }

  clearResourceFilter(): void {
    this.resourceFilter.set('all');
    this.resourceSearch.set('');
  }

  onUserSearchChange(value: string): void {
    this.userSearch.set(value);
    if (!value.trim()) {
      this.userFilter.set('all');
    }
  }

  onUserSelected(email: string): void {
    if (email === 'all') {
      this.userFilter.set('all');
      this.userSearch.set('');
    } else {
      this.userFilter.set(email);
      this.userSearch.set(email);
    }
  }

  clearUserFilter(): void {
    this.userFilter.set('all');
    this.userSearch.set('');
  }

  clearFilters(): void {
    this.statusFilter.set('all');
    this.resourceFilter.set('all');
    this.resourceSearch.set('');
    this.userFilter.set('all');
    this.userSearch.set('');
    this.dateFromFilter.set(null);
    this.dateToFilter.set(null);
  }

  canCancel(reservation: IReservationReadDto): boolean {
    return reservation.status !== 'Cancelled' && new Date(reservation.startTime) > new Date();
  }

  canConfirm(reservation: IReservationReadDto): boolean {
    return reservation.status === 'Pending';
  }

  cancelReservation(id: string): void {
    const confirmed = confirm('Cancel this reservation?');
    if (!confirmed) return;

    this.reservationService.cancel(id).subscribe({
      next: () => {
        this.snackBar.open('Reservation cancelled.', 'Close', { duration: 3000 });
        this.loadReservations();
      },
      error: (err) => {
        const message = err?.error?.detail || err?.error || 'Failed to cancel reservation.';
        this.snackBar.open(message, 'Close', { duration: 5000 });
      }
    });
  }

  confirmReservation(id: string): void {
    this.reservationService.confirm(id).subscribe({
      next: () => {
        this.snackBar.open('Reservation confirmed.', 'Close', { duration: 3000 });
        this.loadReservations();
      },
      error: (err) => {
        const message = extractErrorMessage(err, 'Failed to confirm reservation.');
        this.snackBar.open(message, 'Close', { duration: 5000 });
      }
    });
  }
}