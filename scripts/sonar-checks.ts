interface SonarCheck {
  id: number
  head_sha: string
  app: { id: number } | null
  details_url: string
  status: string
  conclusion: string | null
}

// SonarQube Cloud's GitHub App publishes a separate result for each analysis.
const sonarAppId = 12526

export function fromChecks(checks: readonly SonarCheck[], revision: string, project: string) {
  const dashboard = `https://sonarcloud.io/dashboard?id=${encodeURIComponent(project)}&branch=main`
  const latestCheck = checks
    .filter(check => check.app?.id === sonarAppId && check.head_sha === revision && check.details_url === dashboard)
    .toSorted((a, b) => b.id - a.id)[0]

  if (latestCheck?.status !== 'completed') {
    throw new Error('No completed SonarQube analysis for this main revision')
  }
  if (latestCheck.conclusion !== 'success' && latestCheck.conclusion !== 'failure') {
    throw new Error('Quality gate not computed. Check the latest SonarQube analysis.')
  }
  return {
    project,
    revision,
    check: latestCheck.id,
    status: latestCheck.conclusion === 'success' ? 'passed' as const : 'failed' as const,
  }
}
