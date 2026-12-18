const express = require("express");

// Bootloader control endpoint (mounted at /control in index.js).
// Speaks the same dialect as SkyCord so the Bootloader can drive every bot
// with one payload: { command, enabled }.
// Old Mobby names (globalMaintenance, stopServices, ...) are kept as aliases.
module.exports = (client) => {
  const router = express.Router();

  function setMaintenance(enabled) {
    const mt = client.maintenance;
    if (mt.timer) {
      clearTimeout(mt.timer);
      mt.timer = null;
    }
    mt.active = enabled;
    mt.timed = false;
    mt.endsAt = null;
    mt.duration = null;
    mt.locked = enabled;
  }

  router.post("/", async (req, res) => {
    try {
      // Fail closed: if BOOTLOADER_KEY is missing, nothing is authorized.
      const key = process.env.BOOTLOADER_KEY;
      const auth = req.headers.authorization;

      if (!key || auth !== `Bearer ${key}`) {
        return res.status(401).json({ ok: false, success: false, error: "Unauthorized" });
      }

      const { command, enabled } = req.body || {};
      const cmd = typeof command === "string" ? command : "";
      const on = Boolean(enabled);

      switch (cmd) {
        case "maintenance":
        case "globalMaintenance":
        case "localMaintenance":
          setMaintenance(on);
          break;

        case "stopservices":
        case "stopServices":
          client.servicesStopped = on;
          break;

        case "startservices":
        case "startServices":
          client.servicesStopped = false;
          setMaintenance(false);
          break;

        case "setprefix": {
          const value = req.body?.value;
          if (typeof value !== "string" || value.length < 1 || value.length > 5) {
            return res.status(400).json({ ok: false, success: false, error: "Invalid prefix." });
          }
          client.PREFIX = value;
          return res.json({ ok: true, success: true, command: cmd, prefix: value });
        }

        case "status":
          return res.json({
            ok: true,
            success: true,
            command: cmd,
            state: {
              maintenance: client.isMaintenanceActive(),
              localMaintenance: client.isMaintenanceActive(),
              globalMaintenance: false,
              maintenanceLocked: !!client.maintenance.locked,
              maintenanceTimed: !!client.maintenance.timed,
              maintenanceEndsAt: client.maintenance.endsAt,
              maintenanceDuration: client.maintenance.duration,
              servicesStopped: !!client.servicesStopped,
              prefix: client.PREFIX,
            },
          });

        default:
          return res.status(400).json({ ok: false, success: false, error: "Unknown command." });
      }

      await client.syncPresence?.();
      return res.json({ ok: true, success: true, command: cmd });

    } catch (err) {
      console.error(err);
      return res.status(500).json({ ok: false, success: false, error: err.message });
    }
  });

  return router;
};
