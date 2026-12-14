import { Component, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { Subject, takeUntil } from 'rxjs';
import { OrderService } from '../../../core/api/order.service';
import { errorReason } from '../../../core/http/api-error';
import { Order } from '../../../core/model/order';

/** One of the customer's orders, as the API has it: the names and the prices are the ones it was placed with. */
@Component({
  selector: 'app-order',
  templateUrl: './order.component.html',
  styleUrls: ['./order.component.css']
})
export class OrderComponent implements OnInit, OnDestroy {
  /** Undefined while it loads. */
  order?: Order;
  /** Why it did not load. */
  loadError?: string;

  // the route is orders/:id, so the id is always there
  private readonly id = this.route.snapshot.paramMap.get('id') ?? '';
  private readonly destroyed = new Subject<void>();

  constructor(private readonly orders: OrderService, private readonly route: ActivatedRoute) {}

  ngOnInit(): void {
    this.load();
  }

  ngOnDestroy(): void {
    this.destroyed.next();
    this.destroyed.complete();
  }

  load(): void {
    this.loadError = undefined;
    this.orders
      .read(this.id)
      .pipe(takeUntil(this.destroyed))
      .subscribe({
        next: order => (this.order = order),
        error: err => (this.loadError = errorReason(err, { 404: 'Não encontramos este pedido entre os seus.' }))
      });
  }
}
