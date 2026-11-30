import React, { useState } from 'react';
import {
  X,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Download,
  Trash2,
  ExternalLink,
  Receipt,
  AlertCircle,
  Tag,
  CreditCard,
  Calendar,
} from 'lucide-react';
import { formatCurrency } from '../../utils/formatCurrency';

export default function ReceiptViewer({
  isOpen,
  onClose,
  transaction,
  onDeleteReceipt,
  preferredCurrency = 'BDT',
}) {
  const [zoomLevel, setZoomLevel] = useState(1);
  const [isDeleting, setIsDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (!isOpen || !transaction || !transaction.receiptUrl) return null;

  const handleZoomIn = () => setZoomLevel((prev) => Math.min(prev + 0.25, 3));
  const handleZoomOut = () => setZoomLevel((prev) => Math.max(prev - 0.25, 0.5));
  const handleResetZoom = () => setZoomLevel(1);

  const handleDelete = async () => {
    if (!onDeleteReceipt) return;
    try {
      setIsDeleting(true);
      await onDeleteReceipt(transaction._id);
      setConfirmDelete(false);
      onClose();
    } catch (err) {
      console.error('Failed to remove receipt:', err);
    } finally {
      setIsDeleting(false);
    }
  };

  const formattedDate = transaction.date
    ? new Date(transaction.date).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
    : '';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/80 backdrop-blur-md animate-fade-in">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-3xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden transition-all">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800/80 flex items-center justify-between bg-slate-50/70 dark:bg-slate-800/40">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-500 flex items-center justify-center border border-indigo-200/50 dark:border-indigo-800/50">
              <Receipt className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Receipt & Invoice Proof
                </h3>
                <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border border-emerald-200/60 dark:border-emerald-800/60">
                  Attached Proof
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-2">
                <span>{transaction.note || transaction.category?.name || 'Transaction'}</span>
                <span>•</span>
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  {formatCurrency(transaction.amount, transaction.account?.currency || preferredCurrency)}
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {/* View Full / Original in new tab */}
            <a
              href={transaction.receiptUrl}
              target="_blank"
              rel="noreferrer"
              title="Open full size in new tab"
              className="p-2 rounded-xl text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <ExternalLink className="w-4 h-4" />
            </a>

            {/* Download Button */}
            <a
              href={transaction.receiptUrl}
              download={`receipt_${transaction._id}`}
              title="Download receipt"
              className="p-2 rounded-xl text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <Download className="w-4 h-4" />
            </a>

            {/* Close Button */}
            <button
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors ml-1"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Transaction Summary Info Banner */}
        <div className="px-5 py-2.5 bg-slate-100/70 dark:bg-slate-800/70 border-b border-slate-200/60 dark:border-slate-800 flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-300 font-medium">
          <div className="flex items-center gap-1.5">
            <Tag className="w-3.5 h-3.5 text-slate-400" />
            <span>Category:</span>
            <span className="font-bold text-slate-900 dark:text-white">
              {transaction.category?.name || 'General'}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <CreditCard className="w-3.5 h-3.5 text-slate-400" />
            <span>Account:</span>
            <span className="font-bold text-slate-900 dark:text-white">
              {transaction.account?.name || 'Account'}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-slate-400" />
            <span>Date:</span>
            <span className="font-bold text-slate-900 dark:text-white">
              {formattedDate} {transaction.time && `at ${transaction.time}`}
            </span>
          </div>
        </div>

        {/* Image Preview Canvas */}
        <div className="flex-1 overflow-auto p-4 flex items-center justify-center bg-slate-950/90 relative min-h-[320px] max-h-[60vh] select-none">
          <div
            className="transition-transform duration-200 flex items-center justify-center"
            style={{ transform: `scale(${zoomLevel})` }}
          >
            <img
              src={transaction.receiptUrl}
              alt="Receipt Attachment"
              className="max-w-full max-h-[55vh] object-contain rounded-xl shadow-2xl border border-white/10"
            />
          </div>

          {/* Floating Zoom Controls Bar */}
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-1 bg-slate-900/90 backdrop-blur-md px-3 py-1.5 rounded-2xl border border-slate-700 shadow-xl text-white">
            <button
              type="button"
              onClick={handleZoomOut}
              disabled={zoomLevel <= 0.5}
              title="Zoom Out"
              className="p-1.5 rounded-lg hover:bg-slate-800 disabled:opacity-40 transition-colors"
            >
              <ZoomOut className="w-4 h-4" />
            </button>

            <span className="text-[11px] font-mono px-2 font-bold min-w-[45px] text-center">
              {Math.round(zoomLevel * 100)}%
            </span>

            <button
              type="button"
              onClick={handleZoomIn}
              disabled={zoomLevel >= 3}
              title="Zoom In"
              className="p-1.5 rounded-lg hover:bg-slate-800 disabled:opacity-40 transition-colors"
            >
              <ZoomIn className="w-4 h-4" />
            </button>

            <div className="w-[1px] h-4 bg-slate-700 mx-1" />

            <button
              type="button"
              onClick={handleResetZoom}
              title="Reset Zoom"
              className="p-1.5 rounded-lg hover:bg-slate-800 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Footer with Delete / Action Confirmation */}
        <div className="px-5 py-3.5 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between bg-slate-50/70 dark:bg-slate-800/40">
          {confirmDelete ? (
            <div className="flex items-center justify-between w-full gap-3 animate-fade-in">
              <span className="text-xs text-rose-600 dark:text-rose-400 font-semibold flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 shrink-0" />
                Are you sure you want to remove this receipt proof?
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  disabled={isDeleting}
                  className="px-3 py-1.5 text-xs font-semibold rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleDelete}
                  disabled={isDeleting}
                  className="px-3.5 py-1.5 text-xs font-bold rounded-xl text-white bg-rose-600 hover:bg-rose-500 shadow-md shadow-rose-500/20 transition-all"
                >
                  {isDeleting ? 'Deleting...' : 'Yes, Delete'}
                </button>
              </div>
            </div>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-rose-600 hover:text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-xl transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Remove Receipt
              </button>

              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-semibold bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 text-slate-800 dark:text-slate-100 rounded-xl transition-colors"
              >
                Close Preview
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
