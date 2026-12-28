// obsolete for nam-bonsai lane: Explore now uses util/exploreTabs.js and its own tab bar (kept, not deleted)
import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useSearchParams } from 'react-router-dom';
import { fetchSpecimens, setKind, setSortBy, setSearchQuery } from '../store/contentSlice';
import { isPlant } from '../util/kinds';

export function useExploreSpecimens() {
  const dispatch = useDispatch();
  const { specimens, loading, error, selectedKind, sortBy, searchQuery } = useSelector((state) => state.content);
  const [searchParams] = useSearchParams();

  // Picks up ?q= from the navbar search handoff once, on mount, into Redux —
  // searchQuery lives in Redux (not local state) so kind + search share one
  // "am I filtering?" check below.
  useEffect(() => {
    const q = searchParams.get('q');
    if (q) dispatch(setSearchQuery(q));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Whenever a kind or search filter is active, fetchSpecimens (in contentSlice)
  // pulls the FULL grove instead of just the current sort tab's top 20 —
  // fixes "kind/search outside the top-20 window shows no results."
  const isFiltering = selectedKind !== 'all' || searchQuery.trim() !== '';

  useEffect(() => {
    dispatch(fetchSpecimens());
  }, [dispatch, sortBy, isFiltering]);

  const filteredSpecimens = specimens.filter((specimen) => {
    if (!isPlant(specimen)) return false; // Explore is plants only; the rest live on the Shop page as Curios
    const matchesKind = selectedKind === 'all' || specimen.kind?.includes(selectedKind);
    const q = searchQuery.toLowerCase();
    const matchesSearch = !q || specimen.title?.toLowerCase().includes(q) || specimen.cultivator?.toLowerCase().includes(q);
    return matchesKind && matchesSearch;
  });

  return {
    filteredSpecimens,
    loading,
    error,
    selectedKind,
    sortBy,
    searchQuery,
    setSearchQuery: (q) => dispatch(setSearchQuery(q)),
    setSelectedKind: (kind) => dispatch(setKind(kind)),
    setSortBy: (sort) => dispatch(setSortBy(sort)),
  };
}
