import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { canAccessInstallOutput, installImageForViewer } from "../src/lib/installAccess.js";
import { toApiForViewer } from "../src/lib/serialize.js";

describe("install render visibility", () => {
  it("allows public access only to approved renders", () => {
    const image = "/uploads/install-test.jpg";

    assert.equal(installImageForViewer(image, "approved"), image);
    for (const status of ["pending", "rejected", null, undefined, "unknown"]) {
      assert.equal(installImageForViewer(image, status), null, `public must not see ${status}`);
      assert.equal(canAccessInstallOutput(status), false, `public download must reject ${status}`);
    }
  });

  it("keeps pending and rejected renders available to authenticated admins for review", () => {
    const image = "/uploads/install-test.jpg";

    for (const status of ["approved", "pending", "rejected", null]) {
      assert.equal(canAccessInstallOutput(status, "admin"), true);
      assert.equal(installImageForViewer(image, status, "admin"), image);
    }
  });

  it("does not expose absent renders even to admins", () => {
    assert.equal(installImageForViewer(null, "pending", "admin"), null);
  });

  it("hides unapproved install images from public entity responses but preserves admin review access", () => {
    const pendingModel = {
      id: "model-1",
      installImage: "/uploads/install-model-1.jpg",
      installStatus: "pending",
      image: "/uploads/catalog-model-1.jpg",
    };

    assert.equal(toApiForViewer(pendingModel, "CurtainModel")?.install_image, null);
    assert.equal(
      toApiForViewer(pendingModel, "CurtainModel", "admin")?.install_image,
      pendingModel.installImage,
    );
    assert.equal(
      toApiForViewer({ ...pendingModel, installStatus: "approved" }, "CurtainModel")?.install_image,
      pendingModel.installImage,
    );
    assert.equal(toApiForViewer({ id: "project-1", image: "/uploads/project.jpg" }, "Project")?.install_image, undefined);
  });
});
