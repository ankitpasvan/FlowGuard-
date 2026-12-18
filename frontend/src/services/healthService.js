const CONTROL_PLANE_URL =
  import.meta.env.VITE_CONTROL_PLANE_URL || 'http://localhost:4001';

export async function checkControlPlaneHealth() {
  const response = await fetch(`${CONTROL_PLANE_URL}/health`);

  if (!response.ok) {
    throw new Error(`Health check failed with status ${response.status}`);
  }

  return response.json();
}
