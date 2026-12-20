export class SnapshotStore {
  constructor({ controlPlaneUrl, internalToken, log }) {
    this.controlPlaneUrl = controlPlaneUrl.replace(/\/+$/, '');
    this.internalToken = internalToken;
    this.log = log;
    this.routes = [];
    this.generatedAt = null;
    this.lastRefreshError = null;
  }

  async refresh() {
    try {
      const response = await fetch(`${this.controlPlaneUrl}/internal/route-snapshot`, {
        headers: { 'x-internal-token': this.internalToken },
      });

      if (!response.ok) {
        throw new Error(`Snapshot request failed with ${response.status}`);
      }

      const body = await response.json();
      this.routes = body.data.routes || [];
      this.generatedAt = body.data.generatedAt;
      this.lastRefreshError = null;
      this.log.info({ routeCount: this.routes.length }, 'Route snapshot refreshed');
      return this.routes;
    } catch (error) {
      this.lastRefreshError = error.message;
      this.log.error({ err: error }, 'Route snapshot refresh failed; keeping previous snapshot');
      return this.routes;
    }
  }

  matchRoute(tenantId, method, pathname) {
    const candidates = this.routes
      .filter((route) => route.tenantId === tenantId)
      .filter(
        (route) => route.methods.includes('ALL') || route.methods.includes(method),
      )
      .filter((route) => {
        if (route.pathPrefix === '/') return true;
        return pathname === route.pathPrefix || pathname.startsWith(`${route.pathPrefix}/`);
      })
      .sort((a, b) => b.pathPrefix.length - a.pathPrefix.length);

    return candidates[0] || null;
  }
}
