const PERMISSIONS: Record<string, string[]> = {
  curator: ['listSession', 'viewSession', 'returnPlant', 'forceReturnPlant', 'issuePenalty', 'issueSession', 'listCareTask', 'manageCareTask', 'waivePenalty', 'completeCareTask', 'logVisit', 'viewVisits'],
  botanist: ['tendPlant', 'returnPlant', 'viewSession', 'payPenalty', 'listCareTask', 'viewVisits', 'payFee'],
  apprentice_botanist: ['tendPlant', 'returnPlant', 'viewSession', 'payPenalty', 'listCareTask', 'viewVisits', 'payFee'],
  apprentice: ['tendPlant', 'returnPlant', 'viewSession', 'payPenalty', 'viewVisits', 'payFee'],
  caretaker: ['listCareTask', 'completeCareTask', 'logVisit', 'viewVisits'],
  tourist: ['fosterPlant', 'viewSession', 'returnPlant', 'viewVisits', 'payFee'],
};

export default PERMISSIONS;
