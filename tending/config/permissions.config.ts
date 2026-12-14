const PERMISSIONS: Record<string, string[]> = {
  curator: ['listSession', 'viewSession', 'returnPlant', 'forceReturnPlant', 'issuePenalty', 'issueSession', 'listCareTask', 'manageCareTask', 'waivePenalty', 'completeCareTask'],
  botanist: ['tendPlant', 'returnPlant', 'viewSession', 'payPenalty', 'listCareTask'],
  apprentice: ['tendPlant', 'returnPlant', 'viewSession', 'payPenalty'],
  caretaker: ['listCareTask', 'completeCareTask'],
};

export default PERMISSIONS;
