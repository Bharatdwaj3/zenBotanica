const PERMISSIONS: Record<string, string[]> = {
  curator: ['listSpecimen', 'viewSpecimen', 'addSpecimen', 'editSpecimen', 'delSpecimen', 'decideKit'],
  botanist: ['listSpecimen', 'viewSpecimen', 'decideKit'],
  apprentice_botanist: ['listSpecimen', 'viewSpecimen', 'decideKit'],
  apprentice: ['listSpecimen', 'viewSpecimen'],
  caretaker: ['listSpecimen', 'viewSpecimen', 'tendSpecimen'],
  admin: ['listSpecimen', 'viewSpecimen', 'addSpecimen', 'editSpecimen', 'delSpecimen'],
  faculty: ['listSpecimen', 'viewSpecimen'],
  student: ['listSpecimen', 'viewSpecimen'],
  merchant: ['listSpecimen', 'viewSpecimen', 'suggestKit'],
};

export default PERMISSIONS;