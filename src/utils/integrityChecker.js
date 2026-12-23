// =========================================================================
// src/utils/integrityChecker.js
// FSRMS v2.0 — System Integrity Checker
// =========================================================================

import { detectClientCorruption } from './storageEngine';

export async function runIntegrityCheck(supabase, options = {}) {
  const { runDbChecks = false, silent = false } = options;
  const report = {
    timestamp: new Date().toISOString(),
    clientIssues: [],
    dbIssues: [],
    overallStatus: 'CLEAN', // 'CLEAN' | 'DEGRADED' | 'CRITICAL'
    recommendedAction: null
  };

  // === CLIENT-SIDE CHECKS ===
  try {
    report.clientIssues = await detectClientCorruption();
  } catch (err) {
    report.clientIssues = [{ type: 'CHECK_FAILED', error: err.message, severity: 'HIGH' }];
  }

  // === SUPABASE DB CHECKS (online + permission required) ===
  // Note: RPC check_orphan_transaction_items, check_stale_drafts, dan check_zero_amount_transactions
  // belum tersedia di supabase/schema.sql sehingga dilewati agar tidak memicu error 404 saat refresh.
  if (runDbChecks && supabase) {
    // No-op until corresponding RPCs are provisioned in Supabase
  }

  // === SEVERITY AGGREGATION ===
  const allIssues = [...report.clientIssues, ...report.dbIssues];
  const hasCritical = allIssues.some(i => i.severity === 'CRITICAL');
  const hasHigh = allIssues.some(i => i.severity === 'HIGH');

  if (hasCritical) {
    report.overallStatus = 'CRITICAL';
    report.recommendedAction = 'FREEZE_AND_ALERT';
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('fsrms-hard-failure', { detail: report }));
    }
  } else if (hasHigh) {
    report.overallStatus = 'DEGRADED';
    report.recommendedAction = 'ALERT_IT';
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('sync-total-failure', { detail: report }));
    }
  }

  if (!silent) {
    console.log('[INTEGRITY CHECK]', report.overallStatus, report);
  }

  return report;
}
