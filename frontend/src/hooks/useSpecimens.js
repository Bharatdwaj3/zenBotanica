import { useEffect, useState } from 'react';
import { getSpecimens, setBulkFeatured, setBulkWeeklyBloom } from '../util/groveApi';

export function useSpecimens({ enabled = true } = {}) {
  const [specimenList, setSpecimenList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedSpecimenIds, setSelectedSpecimenIds] = useState(new Set());
  const [bulkSaving, setBulkSaving] = useState(false);

  const fetchSpecimens = async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await getSpecimens();
      setSpecimenList(data);
    } catch (err) {
      setError(err.response ? 'Something went wrong on our end.' : 'Cannot reach the server - check your network.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!enabled) return;
    fetchSpecimens();
  }, [enabled]);

  const toggleSpecimenSelection = (id) => {
    setSelectedSpecimenIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleBulkFeatured = async (featured) => {
    if (selectedSpecimenIds.size === 0) return;
    setBulkSaving(true);
    setError('');
    try {
      await setBulkFeatured({ ids: Array.from(selectedSpecimenIds), featured });
      await fetchSpecimens();
      setSelectedSpecimenIds(new Set());
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update featured status');
    } finally {
      setBulkSaving(false);
    }
  };

  const handleBulkWeeklyBloom = async (weeklyBloom) => {
    if (selectedSpecimenIds.size === 0) return;
    setBulkSaving(true);
    setError('');
    try {
      await setBulkWeeklyBloom({ ids: Array.from(selectedSpecimenIds), weeklyBloom });
      await fetchSpecimens();
      setSelectedSpecimenIds(new Set());
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update weekly bloom status');
    } finally {
      setBulkSaving(false);
    }
  };

  const toggleFeatured = async (specimen) => {
    setError('');
    try {
      await setBulkFeatured({ ids: [specimen.id], featured: !specimen.featured });
      await fetchSpecimens();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update featured status');
    }
  };

  const toggleWeeklyBloom = async (specimen) => {
    setError('');
    try {
      await setBulkWeeklyBloom({ ids: [specimen.id], weeklyBloom: !specimen.weeklyBloom });
      await fetchSpecimens();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update weekly bloom status');
    }
  };

  return {
    specimenList,
    loading,
    error,
    selectedSpecimenIds,
    bulkSaving,
    toggleSpecimenSelection,
    handleBulkFeatured,
    handleBulkWeeklyBloom,
    toggleFeatured,
    toggleWeeklyBloom,
    refetch: fetchSpecimens,
  };
}
