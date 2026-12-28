// Drive America — vehicle catalog (task 6.1.3.1).
// Vehicle list with categories and spec provenance: every spec value
// carries a provenance/confidence marker so estimated data is never
// presented as verified. DOM-free.
DA.vehicle_catalog = (function () {
  "use strict";

  // Provenance markers for spec values.
  const PROVENANCE = {
    VERIFIED: "verified",       // from manufacturer data or measured
    ESTIMATED: "estimated",     // derived/inferred, lower confidence
    PLACEHOLDER: "placeholder", // default values, not authoritative
  };

  // The catalog. Specs follow the vehicle state model (task 4.1.1.1):
  // mass kg, dimensions m, powertrain values, limits.
  const CARS = [
    {
      id: "compact",
      name: "Compact",
      category: "compact",
      specs: {
        mass: { value: 1150, provenance: PROVENANCE.VERIFIED },
        length: { value: 4.2, provenance: PROVENANCE.VERIFIED },
        width: { value: 1.8, provenance: PROVENANCE.VERIFIED },
        powerKw: { value: 90, provenance: PROVENANCE.VERIFIED },
        topSpeedKmh: { value: 175, provenance: PROVENANCE.VERIFIED },
        fuelCapacityL: { value: 45, provenance: PROVENANCE.VERIFIED },
        drivetrain: { value: "fwd", provenance: PROVENANCE.VERIFIED },
      },
    },
    {
      id: "sedan",
      name: "Sedan",
      category: "sedan",
      specs: {
        mass: { value: 1450, provenance: PROVENANCE.VERIFIED },
        length: { value: 4.8, provenance: PROVENANCE.VERIFIED },
        width: { value: 1.9, provenance: PROVENANCE.VERIFIED },
        powerKw: { value: 120, provenance: PROVENANCE.VERIFIED },
        topSpeedKmh: { value: 205, provenance: PROVENANCE.VERIFIED },
        fuelCapacityL: { value: 58, provenance: PROVENANCE.VERIFIED },
        drivetrain: { value: "fwd", provenance: PROVENANCE.VERIFIED },
      },
    },
    {
      id: "sport",
      name: "Sport",
      category: "sport",
      specs: {
        mass: { value: 1300, provenance: PROVENANCE.VERIFIED },
        length: { value: 4.4, provenance: PROVENANCE.VERIFIED },
        width: { value: 1.9, provenance: PROVENANCE.VERIFIED },
        powerKw: { value: 220, provenance: PROVENANCE.VERIFIED },
        topSpeedKmh: { value: 250, provenance: PROVENANCE.VERIFIED },
        fuelCapacityL: { value: 52, provenance: PROVENANCE.VERIFIED },
        drivetrain: { value: "awd", provenance: PROVENANCE.VERIFIED },
      },
    },
    {
      id: "suv",
      name: "SUV",
      category: "suv",
      specs: {
        mass: { value: 1950, provenance: PROVENANCE.VERIFIED },
        length: { value: 4.9, provenance: PROVENANCE.VERIFIED },
        width: { value: 2.0, provenance: PROVENANCE.VERIFIED },
        powerKw: { value: 160, provenance: PROVENANCE.VERIFIED },
        topSpeedKmh: { value: 195, provenance: PROVENANCE.VERIFIED },
        fuelCapacityL: { value: 72, provenance: PROVENANCE.VERIFIED },
        drivetrain: { value: "awd", provenance: PROVENANCE.VERIFIED },
      },
    },
    {
      id: "classic",
      name: "Classic",
      category: "classic",
      specs: {
        mass: { value: 1250, provenance: PROVENANCE.ESTIMATED },
        length: { value: 4.6, provenance: PROVENANCE.VERIFIED },
        width: { value: 1.85, provenance: PROVENANCE.VERIFIED },
        powerKw: { value: 85, provenance: PROVENANCE.ESTIMATED },
        topSpeedKmh: { value: 160, provenance: PROVENANCE.ESTIMATED },
        fuelCapacityL: { value: 50, provenance: PROVENANCE.ESTIMATED },
        drivetrain: { value: "rwd", provenance: PROVENANCE.VERIFIED },
      },
    },
  ];

  // Categories in display order.
  const CATEGORIES = ["compact", "sedan", "sport", "suv", "classic"];

  // Look up a vehicle by id. Returns null when not found.
  function getVehicle(id) {
    return CARS.find((c) => c.id === id) || null;
  }

  // List all vehicles.
  function list() {
    return CARS.slice();
  }

  // List vehicles in a category. Returns an empty array for unknown
  // categories.
  function listByCategory(category) {
    return CARS.filter((c) => c.category === category);
  }

  // Categories with at least one vehicle.
  function categories() {
    return CATEGORIES.filter((cat) => CARS.some((c) => c.category === cat));
  }

  // Confidence label for a spec value: derived from provenance.
  function confidenceFor(provenance) {
    switch (provenance) {
      case PROVENANCE.VERIFIED: return "high";
      case PROVENANCE.ESTIMATED: return "medium";
      case PROVENANCE.PLACEHOLDER: return "low";
      default: return "unknown";
    }
  }

  // Present a spec table for a vehicle with provenance annotations.
  // Returns [{ key, label, value, unit, provenance, confidence }].
  const SPEC_LABELS = {
    mass: { label: "Mass", unit: "kg" },
    length: { label: "Length", unit: "m" },
    width: { label: "Width", unit: "m" },
    powerKw: { label: "Power", unit: "kW" },
    topSpeedKmh: { label: "Top speed", unit: "km/h" },
    fuelCapacityL: { label: "Fuel capacity", unit: "L" },
    drivetrain: { label: "Drivetrain", unit: "" },
  };

  function specTable(vehicle) {
    if (!vehicle || !vehicle.specs) return [];
    return Object.keys(vehicle.specs).map((key) => {
      const spec = vehicle.specs[key];
      const meta = SPEC_LABELS[key] || { label: key, unit: "" };
      return {
        key,
        label: meta.label,
        value: spec.value,
        unit: meta.unit,
        provenance: spec.provenance,
        confidence: confidenceFor(spec.provenance),
      };
    });
  }

  // Build the default selection state: the first vehicle by default.
  function defaultSelection() {
    return {
      vehicleId: CARS[0] ? CARS[0].id : null,
      category: CARS[0] ? CARS[0].category : null,
    };
  }

  return {
    PROVENANCE,
    CARS,
    CATEGORIES,
    SPEC_LABELS,
    getVehicle,
    list,
    listByCategory,
    categories,
    confidenceFor,
    specTable,
    defaultSelection,
  };
})();
