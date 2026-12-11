import {
  AlertTriangle,
  MessageSquare,
  RefreshCw,
  Send,
  Star,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  listCanteenReviews,
  markOrderNoShow,
  replyToCanteenReview,
} from '../../../api/canteenAdminApi';
import { getKitchenQueue } from '../../../api/ordersApi';
import {
  Button,
  Card,
  CardBody,
  CardHeader,
  DataTable,
  EmptyState,
  ErrorBanner,
  Modal,
  SkeletonRows,
  StatusPill,
  useToast,
  type TableColumn,
} from '../../../components/ui';
import { getErrorMessage } from '../../../core/api';
import { useAuth } from '../../../core/auth';
import { formatAuditTimestamp } from '../../../core/utils/formatters';
import { formatEstimatedPrepMinutes } from '../../staff/utils/orderEta';
import type { CanteenReviewDto } from '../../../types/canteenAdmin';
import type { KitchenOrderDto } from '../../../types/orders';
import { MissingCanteenNotice } from '../components/MissingCanteenNotice';
import {
  NO_SHOW_GRACE_MINUTES,
  getReadyElapsedMinutes,
  isOrderNoShowEligible,
} from '../utils';

export function ReviewsNoShowsPage() {
  const { profile } = useAuth();
  const { pushToast } = useToast();
  const canteenId = profile?.canteen_id ?? null;

  const [readyOrders, setReadyOrders] = useState<KitchenOrderDto[]>([]);
  const [noShowsLoading, setNoShowsLoading] = useState(true);
  const [noShowsError, setNoShowsError] = useState<string | null>(null);
  const [showAllReady, setShowAllReady] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const [strikeTarget, setStrikeTarget] = useState<KitchenOrderDto | null>(null);
  const [markingStrike, setMarkingStrike] = useState(false);
  const [strikeError, setStrikeError] = useState<string | null>(null);

  const [reviews, setReviews] = useState<CanteenReviewDto[]>([]);
  const [reviewsLoading, setReviewsLoading] = useState(true);
  const [reviewsError, setReviewsError] = useState<string | null>(null);
  const [unansweredOnly, setUnansweredOnly] = useState(false);

  const [activeReplyId, setActiveReplyId] = useState<string | null>(null);
  const [replyDraft, setReplyDraft] = useState('');
  const [replySaving, setReplySaving] = useState(false);
  const [replyError, setReplyError] = useState<string | null>(null);

  const loadReadyOrders = useCallback(async (signal?: AbortSignal) => {
    setNoShowsLoading(true);
    setNoShowsError(null);
    try {
      const queue = await getKitchenQueue(signal, { status: 'READY' });
      setReadyOrders(queue.orders.filter((order) => order.status === 'READY'));
      setNowMs(Date.now());
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setNoShowsError(getErrorMessage(err, 'Failed to load READY orders for no-show review.'));
    } finally {
      setNoShowsLoading(false);
    }
  }, []);

  const loadReviews = useCallback(
    async (signal?: AbortSignal) => {
      setReviewsLoading(true);
      setReviewsError(null);
      try {
        const list = await listCanteenReviews({ unansweredOnly }, signal);
        setReviews(list);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setReviewsError(getErrorMessage(err, 'Failed to load customer reviews.'));
      } finally {
        setReviewsLoading(false);
      }
    },
    [unansweredOnly],
  );

  useEffect(() => {
    if (!canteenId) {
      setNoShowsLoading(false);
      setReviewsLoading(false);
      return;
    }
    const controller = new AbortController();
    void loadReadyOrders(controller.signal);
    return () => controller.abort();
  }, [canteenId, loadReadyOrders]);

  useEffect(() => {
    if (!canteenId) return;
    const controller = new AbortController();
    void loadReviews(controller.signal);
    return () => controller.abort();
  }, [canteenId, loadReviews]);

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const eligibleOrders = useMemo(
    () => readyOrders.filter((order) => isOrderNoShowEligible(order, nowMs)),
    [readyOrders, nowMs],
  );

  const displayedOrders = showAllReady ? readyOrders : eligibleOrders;

  const averageRating = useMemo(() => {
    if (reviews.length === 0) return null;
    const sum = reviews.reduce((acc, r) => acc + r.rating, 0);
    return (sum / reviews.length).toFixed(1);
  }, [reviews]);

  if (!canteenId) {
    return <MissingCanteenNotice />;
  }

  const handleConfirmStrike = async () => {
    if (!strikeTarget) return;
    setMarkingStrike(true);
    setStrikeError(null);
    try {
      const result = await markOrderNoShow(strikeTarget.id);
      setReadyOrders((prev) => prev.filter((o) => o.id !== strikeTarget.id));
      const suspensionNote = result.suspended_until
        ? ` Account suspended until ${formatAuditTimestamp(result.suspended_until)}.`
        : '';
      pushToast(
        `Order #${strikeTarget.order_number} marked no-show. Strikes: ${result.strikes_before} -> ${result.strikes_after}.${suspensionNote}`,
        'success',
      );
      setStrikeTarget(null);
    } catch (err) {
      const msg = getErrorMessage(err, 'Failed to mark order as no-show.');
      setStrikeError(msg);
      pushToast(msg, 'error');
    } finally {
      setMarkingStrike(false);
    }
  };

  const handleSubmitReply = async (event: FormEvent<HTMLFormElement>, reviewId: string) => {
    event.preventDefault();
    const trimmed = replyDraft.trim();
    if (!trimmed) {
      setReplyError('Reply text cannot be empty.');
      return;
    }

    setReplySaving(true);
    setReplyError(null);
    try {
      const updated = await replyToCanteenReview(reviewId, { admin_reply: trimmed });
      setReviews((prev) =>
        prev
          .map((row) => (row.id === reviewId ? updated : row))
          .filter((row) => (!unansweredOnly ? true : !row.admin_reply)),
      );
      setActiveReplyId(null);
      setReplyDraft('');
      pushToast('Reply posted to customer review.', 'success');
    } catch (err) {
      setReplyError(getErrorMessage(err, 'Failed to submit review reply.'));
    } finally {
      setReplySaving(false);
    }
  };

  const noShowColumns: TableColumn<KitchenOrderDto>[] = [
    {
      key: 'order_number',
      header: 'Order',
      render: (order) => (
        <span className="font-mono text-sm font-semibold text-slate-900">
          #{order.order_number}
        </span>
      ),
    },
    {
      key: 'customer',
      header: 'Customer',
      render: (order) => (
        <div>
          <p className="font-medium text-slate-900">{order.customer_name || 'Campus Customer'}</p>
          <p className="text-xs text-slate-500">
            {order.is_takeaway ? 'Takeaway' : 'Dine-in'} · {order.items.length} item
            {order.items.length === 1 ? '' : 's'}
          </p>
        </div>
      ),
    },
    {
      key: 'ready_by',
      header: 'Estimated Ready Time',
      render: (order) => {
        const prepLabel = formatEstimatedPrepMinutes(order.estimated_prep_minutes, true);
        return (
          <div>
            <span className="font-mono text-xs text-slate-600">
              {formatAuditTimestamp(order.estimated_ready_at ?? order.target_ready_by_time)}
            </span>
            {prepLabel && (
              <p className="text-[11px] text-slate-500 tabular-nums">Prep: {prepLabel}</p>
            )}
          </div>
        );
      },
    },
    {
      key: 'eligibility',
      header: 'Grace Window',
      render: (order) => {
        const eligible = isOrderNoShowEligible(order, nowMs);
        const elapsed = getReadyElapsedMinutes(order, nowMs);
        if (elapsed === null) return <StatusPill label="READY" tone="slate" />;
        return eligible ? (
          <StatusPill label={`Eligible (+${elapsed}m overdue)`} tone="rose" />
        ) : (
          <StatusPill
            label={`Grace period (${Math.max(0, elapsed)}m / ${NO_SHOW_GRACE_MINUTES}m)`}
            tone="slate"
          />
        );
      },
    },
    {
      key: 'action',
      header: 'Strike Action',
      align: 'right',
      render: (order) => {
        const eligible = isOrderNoShowEligible(order, nowMs);
        return (
          <Button
            size="sm"
            variant="danger"
            disabled={!eligible}
            onClick={() => {
              setStrikeTarget(order);
              setStrikeError(null);
            }}
            icon={<AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />}
          >
            Mark No-Show
          </Button>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Reviews &amp; No-Show Strikes
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Issue consumer no-show strikes on uncollected READY orders past the {NO_SHOW_GRACE_MINUTES}
            -minute grace period and respond to customer feedback.
          </p>
        </div>

        <Button
          variant="secondary"
          size="sm"
          onClick={() => {
            void loadReadyOrders();
            void loadReviews();
          }}
          loading={noShowsLoading || reviewsLoading}
          icon={<RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />}
        >
          Refresh All
        </Button>
      </div>

      <Card>
        <CardHeader className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-semibold text-slate-900">
                No-Show Eligible Orders
              </h2>
              <StatusPill
                label={`${eligibleOrders.length} eligible`}
                tone={eligibleOrders.length > 0 ? 'rose' : 'emerald'}
              />
            </div>
            <p className="text-xs text-slate-500">
              Orders remain eligible once {NO_SHOW_GRACE_MINUTES} minutes elapse past target ready
              time.
            </p>
          </div>

          <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={showAllReady}
              onChange={(e) => setShowAllReady(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            Show READY orders still in grace period ({readyOrders.length})
          </label>
        </CardHeader>

        {noShowsError && (
          <CardBody>
            <ErrorBanner
              title="Unable to Load Ready Orders"
              message={noShowsError}
              onRetry={() => void loadReadyOrders()}
            />
          </CardBody>
        )}

        <DataTable
          columns={noShowColumns}
          rows={displayedOrders}
          rowKey={(order) => order.id}
          loading={noShowsLoading}
          emptyVariant="generic"
          emptyTitle={
            showAllReady
              ? 'No READY orders awaiting pickup'
              : 'No orders past the 15-minute grace window'
          }
          emptyDescription={
            showAllReady
              ? 'All completed orders have already been collected or resolved.'
              : 'Orders past 15 minutes from target ready time will appear here for strike review.'
          }
        />
      </Card>

      <Card>
        <CardHeader className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold text-slate-900">Customer Reviews</h2>
              {averageRating && (
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                  <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" aria-hidden="true" />
                  {averageRating} / 5 ({reviews.length})
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500">
              Ratings and written feedback from campus consumers for your canteen
            </p>
          </div>

          <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={unansweredOnly}
              onChange={(e) => setUnansweredOnly(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            Unanswered reviews only
          </label>
        </CardHeader>

        <CardBody>
          {reviewsError && (
            <ErrorBanner
              title="Unable to Load Reviews"
              message={reviewsError}
              onRetry={() => void loadReviews()}
            />
          )}

          {reviewsLoading && reviews.length === 0 ? (
            <SkeletonRows rows={3} columns={2} />
          ) : reviews.length === 0 ? (
            <EmptyState
              variant="generic"
              title={unansweredOnly ? 'All reviews have been answered' : 'No customer reviews yet'}
              description={
                unansweredOnly
                  ? 'Toggle off the unanswered filter to inspect all historical ratings.'
                  : 'Submitted ratings and comments will appear here once orders are reviewed.'
              }
            />
          ) : (
            <div className="divide-y divide-slate-200">
              {reviews.map((review) => {
                const isReplying = activeReplyId === review.id;
                return (
                  <div key={review.id} className="py-4 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <div className="flex items-center gap-0.5" aria-label={`${review.rating} out of 5 stars`}>
                          {[1, 2, 3, 4, 5].map((starIdx) => (
                            <Star
                              key={starIdx}
                              className={`h-4 w-4 ${
                                starIdx <= review.rating
                                  ? 'fill-amber-400 text-amber-400'
                                  : 'text-slate-200'
                              }`}
                              aria-hidden="true"
                            />
                          ))}
                        </div>
                        <StatusPill label={`${review.rating}.0 / 5`} tone="amber" />
                      </div>
                      <span className="font-mono text-xs text-slate-500">
                        {formatAuditTimestamp(review.created_at)}
                      </span>
                    </div>

                    <p className="mt-2 text-sm text-slate-800">
                      {review.feedback_text?.trim() || (
                        <span className="italic text-slate-400">No written comment provided.</span>
                      )}
                    </p>

                    {review.admin_reply ? (
                      <div className="mt-3 rounded-lg border border-indigo-100 bg-indigo-50/50 px-3.5 py-2.5 text-sm text-slate-800">
                        <p className="text-xs font-semibold uppercase tracking-wider text-indigo-700">
                          Canteen Reply
                        </p>
                        <p className="mt-1">{review.admin_reply}</p>
                      </div>
                    ) : isReplying ? (
                      <form
                        onSubmit={(e) => void handleSubmitReply(e, review.id)}
                        className="mt-3 space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3"
                      >
                        {replyError && (
                          <ErrorBanner title="Reply Failed" message={replyError} />
                        )}
                        <textarea
                          rows={2}
                          required
                          maxLength={500}
                          value={replyDraft}
                          onChange={(e) => setReplyDraft(e.target.value)}
                          placeholder="Write a polite response to this feedback..."
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                        />
                        <div className="flex items-center justify-end gap-2">
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            disabled={replySaving}
                            onClick={() => {
                              setActiveReplyId(null);
                              setReplyDraft('');
                              setReplyError(null);
                            }}
                          >
                            Cancel
                          </Button>
                          <Button
                            type="submit"
                            size="sm"
                            loading={replySaving}
                            icon={<Send className="h-3.5 w-3.5" aria-hidden="true" />}
                          >
                            Post Reply
                          </Button>
                        </div>
                      </form>
                    ) : (
                      <div className="mt-3">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => {
                            setActiveReplyId(review.id);
                            setReplyDraft('');
                            setReplyError(null);
                          }}
                          icon={<MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />}
                        >
                          Reply
                        </Button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </CardBody>
      </Card>

      <Modal
        open={Boolean(strikeTarget)}
        title="Confirm No-Show Strike"
        description={
          strikeTarget
            ? `Mark Order #${strikeTarget.order_number} as an uncollected no-show?`
            : undefined
        }
        onClose={() => setStrikeTarget(null)}
        disableClose={markingStrike}
        footer={
          <>
            <Button variant="secondary" onClick={() => setStrikeTarget(null)} disabled={markingStrike}>
              Cancel
            </Button>
            <Button
              variant="danger"
              loading={markingStrike}
              onClick={() => void handleConfirmStrike()}
            >
              Confirm No-Show Strike
            </Button>
          </>
        }
      >
        <div className="space-y-3 text-sm text-slate-600">
          <p>
            This transitions the order out of <strong>READY</strong>, logs a consumer no-show
            strike, and automatically suspends the account if campus strike limits are reached.
          </p>
          {strikeError && <ErrorBanner title="Action Blocked" message={strikeError} />}
        </div>
      </Modal>
    </div>
  );
}
