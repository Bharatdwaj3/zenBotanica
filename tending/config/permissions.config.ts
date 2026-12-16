const PERMISSIONS: Record<string, string[]> = {
  curator: ['listSession', 'viewSession', 'returnPlant', 'forceReturnPlant', 'issuePenalty', 'issueSession', 'listCareTask', 'manageCareTask', 'waivePenalty', 'completeCareTask', 'logVisit', 'viewVisits'],
  botanist: ['tendPlant', 'returnPlant', 'viewSession', 'payPenalty', 'listCareTask', 'fosterPlant', 'viewVisits'],
  apprentice: ['tendPlant', 'returnPlant', 'viewSession', 'payPenalty', 'fosterPlant', 'viewVisits'],
  caretaker: ['listCareTask', 'completeCareTask', 'logVisit', 'viewVisits'],
};

export default PERMISSIONS;
