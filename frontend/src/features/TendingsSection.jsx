import React, { useState } from 'react';
import { Leaf } from 'lucide-react';
import { useGardenerDirectory } from '../hooks/useGardenerDirectory';
import { buildGardenerRows } from '../util/buildGardenerRows';
import TendingListItem from '../components/TendingListItem';
import StatCard from '../components/StatCard';
import TendingsTable from './TendingsTable';
import GardenersTable from './GardenersTable';
import GardenerDrawer from './GardenerDrawer';
import GardenerSearchFilter from './GardenerSearchFilter';
import PenaltiesSection from './PenaltiesSection';
import { issueTending } from '../util/tendingApi';
import { useSpecimens } from '../hooks/useSpecimens';

const TendingsSection = ({
  isAdmin,
  tendings,
  loading,
  error,
  returnError,
  returningId,
  handleReturn,
  extendingId,
  extendError,
  handleExtend,
  isWilting,
  totalPenaltiesOwed,
  handlePayPenalty,
  payingPenaltyForTendingId,
  payPenaltyError,
  handleWaivePenalty,
  waivingPenaltyForTendingId,
  waivePenaltyError,
}) => {
  const { masterList, apprenticeList, directoryLoading } = useGardenerDirectory(isAdmin);
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [selectedGardener, setSelectedGardener] = useState(null);
  const [showWiltingOnly, setShowWiltingOnly] = useState(false);
  const [showIssueModal, setShowIssueModal] = useState(false);
  const [issueSpecimen, setIssueSpecimen] = useState(null);
  const [specimenQuery, setSpecimenQuery] = useState('');
  const [issueUserId, setIssueUserId] = useState('');
  const [issuing, setIssuing] = useState(false);
  const [issueError, setIssueError] = useState('');
  const [issueSuccess, setIssueSuccess] = useState('');
  const { specimenList: issueSpecimenOptions } = useSpecimens({ enabled: showIssueModal });
  const specimenResults = specimenQuery.trim()
    ? issueSpecimenOptions
        .filter((b) => `${b.title} ${b.cultivator}`.toLowerCase().includes(specimenQuery.trim().toLowerCase()))
        .slice(0, 8)
    : [];

  if (loading || (isAdmin && directoryLoading)) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const renderTendingItem = (tending) => (
    <TendingListItem
      key={tending.id}
      tending={tending}
      wilting={isWilting(tending)}
      returning={returningId === tending.id}
      onReturn={handleReturn}
      payingPenalty={payingPenaltyForTendingId === tending.id}
      onPayPenalty={handlePayPenalty}
      isAdmin={isAdmin}
    />
  );

  if (!isAdmin) {
    return (
      <div>
        {error && <p className="text-sm text-primary mb-6">{error}</p>}
        {returnError && <p className="text-sm text-primary mb-6">{returnError}</p>}
        {extendError && <p className="text-sm text-primary mb-6">{extendError}</p>}
        {payPenaltyError && <p className="text-sm text-red-500 mb-6">{payPenaltyError}</p>}
        <TendingsTable
          tendings={tendings}
          isWilting={isWilting}
          onReturn={handleReturn}
          returningId={returningId}
          onExtend={handleExtend}
          extendingId={extendingId}
        />
        <div className="mt-8">
          <PenaltiesSection />
        </div>
      </div>
    );
  }

  const allRows = buildGardenerRows(masterList, apprenticeList, tendings, isWilting);
  const directoryUserIds = new Set(allRows.map((row) => row.userId).filter(Boolean));
  const unresolvedTendings = tendings.filter((tending) => !directoryUserIds.has(tending.userId));

  const visibleRows = allRows.filter((row) => {
    const matchesRole = roleFilter === 'all' || row.role === roleFilter;
    const matchesSearch = row.name.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesWilting = !showWiltingOnly || row.wilting > 0;
    return matchesRole && matchesSearch && matchesWilting;
  });

  const activeTendingCount = tendings.filter((tending) => !tending.returnedAt).length;
  const wiltingCount = tendings.filter(isWilting).length;
  const totalGardeners = masterList.length + apprenticeList.length;

  return (
    <div>
      {error && <p className="text-sm text-primary mb-6">{error}</p>}
      {returnError && <p className="text-sm text-primary mb-6">{returnError}</p>}
      {payPenaltyError && <p className="text-sm text-red-500 mb-6">{payPenaltyError}</p>}
      {waivePenaltyError && <p className="text-sm text-red-500 mb-6">{waivePenaltyError}</p>}

      {/* Curator quick-action buttons */}
      <div className="flex flex-wrap gap-3 mb-6">
        <button
          type="button"
          onClick={() => { setShowIssueModal(true); setIssueError(""); setIssueSuccess(""); }}
          className="btn-primary"
        >
          <span className="text-lg leading-none">+</span> Issue Tending
        </button>
        <button
          type="button"
          onClick={() => window.location.href = "/staff/new"}
          className="btn-outline"
        >
          <span className="text-lg leading-none">+</span> Add New Plant
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        <StatCard label="Plants being tended" value={activeTendingCount} />
        <StatCard
          label="Wilting Items"
          value={wiltingCount}
          danger={wiltingCount > 0}
          onClick={() => setShowWiltingOnly((prev) => !prev)}
          active={showWiltingOnly}
        />
        <StatCard label="Unpaid Penalties" value={`₹${totalPenaltiesOwed}`} danger={totalPenaltiesOwed > 0} />
        <StatCard label="Plant parents" value={totalGardeners} />
      </div>

      <GardenerSearchFilter
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        roleFilter={roleFilter}
        onRoleFilterChange={setRoleFilter}
      />

      {visibleRows.length === 0 ? (
        <div className="bg-card rounded-2xl border border-border p-12 text-center text-foreground/60">
          <Leaf size={32} className="mx-auto mb-3 text-foreground/20" />
          No gardeners match this search.
        </div>
      ) : (
        <GardenersTable rows={visibleRows} onSelect={setSelectedGardener} />
      )}

      {unresolvedTendings.length > 0 && (
        <div className="mt-8">
          <h3 className="text-lg font-bold mb-1">Unresolved tends</h3>
          <p className="text-sm text-foreground/50 mb-3">
            These tendings reference a user not found in the current directory.
          </p>
          <TendingsTable
            tendings={unresolvedTendings}
            isWilting={isWilting}
            onReturn={handleReturn}
            returningId={returningId}
            onWaivePenalty={handleWaivePenalty}
            waivingPenaltyForTendingId={waivingPenaltyForTendingId}
            checkedOutLabel="Checked out"
            emptyNoun="orphaned tendings"
          />
        </div>
      )}

      {/* Issue Tending Modal */}
      {showIssueModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-card border border-border rounded-2xl p-6 w-full max-w-md shadow-xl">
            <h3 className="text-lg font-bold mb-4">Hand over a plant</h3>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1.5">Plant</label>
                {issueSpecimen ? (
                  <div className="flex items-center justify-between px-3 py-2 rounded-xl border border-border bg-background text-sm">
                    <span className="truncate">{issueSpecimen.title} — {issueSpecimen.cultivator}</span>
                    <button type="button" onClick={() => setIssueSpecimen(null)} className="text-xs text-foreground/50 hover:text-foreground ml-2">Change</button>
                  </div>
                ) : (
                  <div>
                    <input
                      type="text"
                      value={specimenQuery}
                      onChange={(e) => setSpecimenQuery(e.target.value)}
                      placeholder="Search name or cultivator…"
                      className="w-full px-3 py-2 rounded-xl border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
                    />
                    {specimenResults.length > 0 && (
                      <div className="mt-1 max-h-40 overflow-y-auto rounded-xl border border-border bg-background">
                        {specimenResults.map((b) => (
                          <button
                            key={b.id}
                            type="button"
                            onClick={() => { setIssueSpecimen(b); setSpecimenQuery(''); }}
                            className="w-full text-left px-3 py-2 text-sm hover:bg-foreground/5"
                          >
                            {b.title} — {b.cultivator}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium mb-1.5">Plant parent</label>
                <select
                  value={issueUserId}
                  onChange={(e) => setIssueUserId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
                >
                  <option value="">Select a plant parent…</option>
                  {[...masterList, ...apprenticeList].map((m) => (
                    <option key={m.id || m.userId} value={m.id || m.userId}>
                      {m.name || m.displayName || m.email} ({m.role || "gardener"})
                    </option>
                  ))}
                </select>
              </div>

              {issueError && <p className="text-sm text-red-500">{issueError}</p>}
              {issueSuccess && <p className="text-sm text-green-600">{issueSuccess}</p>}
            </div>

            <div className="flex gap-3 mt-6">
              <button
                type="button"
                disabled={issuing || !issueSpecimen || !issueUserId}
                onClick={async () => {
                  setIssuing(true);
                  setIssueError("");
                  setIssueSuccess("");
                  try {
                    await issueTending({ specimenId: issueSpecimen.id, userId: Number(issueUserId) });
                    setIssueSuccess("Tending issued successfully");
                    setIssueSpecimen(null);
                    setSpecimenQuery("");
                    setIssueUserId("");
                    setTimeout(() => setShowIssueModal(false), 1200);
                  } catch (err) {
                    setIssueError(err.response?.data?.message || "Failed to issue tending");
                  } finally {
                    setIssuing(false);
                  }
                }}
                className="flex-1 btn-primary disabled:opacity-50"
              >
                {issuing ? "Issuing…" : "Hand over a plant"}
              </button>
              <button
                type="button"
                onClick={() => setShowIssueModal(false)}
                className="btn-outline"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      <GardenerDrawer gardener={selectedGardener} renderTending={renderTendingItem} onClose={() => setSelectedGardener(null)} />
    </div>
  );
};

export default TendingsSection;
