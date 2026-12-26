const PERMISSIONS: Record<string, string[]> = {
  curator: ['listSession', 'viewSession', 'returnPlant', 'forceReturnPlant', 'issuePenalty', 'issueSession', 'listCareTask', 'manageCareTask', 'waivePenalty', 'completeCareTask', 'logVisit', 'viewVisits'],
  botanist: ['tendPlant', 'returnPlant', 'viewSession', 'payPenalty', 'listCareTask', 'fosterPlant', 'viewVisits', 'payFee'],
  apprentice_botanist: ['tendPlant', 'returnPlant', 'viewSession', 'payPenalty', 'listCareTask', 'fosterPlant', 'viewVisits', 'payFee'],
  apprentice: ['tendPlant', 'returnPlant', 'viewSession', 'payPenalty', 'fosterPlant', 'viewVisits', 'payFee'],
  caretaker: ['listCareTask', 'completeCareTask', 'logVisit', 'viewVisits'],
};

export default PERMISSIONS;
