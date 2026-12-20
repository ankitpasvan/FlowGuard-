import { Router } from 'express';

export function createHealthRouter(service, { phase = 3, rootInfo = true } = {}) {
  const router = Router();

  router.get('/health', (req, res) => {
    res.status(200).json({
      success: true,
      service,
      status: 'ok',
      phase,
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.round(process.uptime()),
      requestId: req.id,
    });
  });

  if (rootInfo) {
    router.get('/', (req, res) => {
      res.status(200).json({
        success: true,
        service,
        message: `FlowGuard ${service} is running`,
        phase,
        requestId: req.id,
      });
    });
  }

  return router;
}
