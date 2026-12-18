import { Router } from 'express';

export function createHealthRouter(service) {
  const router = Router();

  router.get('/health', (req, res) => {
    res.status(200).json({
      success: true,
      service,
      status: 'ok',
      phase: 1,
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.round(process.uptime()),
      requestId: req.id,
    });
  });

  router.get('/', (req, res) => {
    res.status(200).json({
      success: true,
      service,
      message: 'FlowGuard Phase 1 foundation service is running',
      phase: 1,
      requestId: req.id,
    });
  });

  return router;
}
