// OpenSTEM Initiative: parametric box with a lid (millimetres)
// Open in OpenSCAD. F5 previews, F6 renders, then export STL.
// Print a small test first and adjust "clearance" for your printer.

inner     = [60, 40, 20];  // inside width, depth, height
wall      = 1.6;
base      = 1.2;           // floor and lid-top thickness
lip       = 4;             // depth of the lid lip
clearance = 0.25;          // gap on each side between lip and box
show_box  = true;
show_lid  = true;

outer_x = inner.x + 2 * wall;
outer_y = inner.y + 2 * wall;

module box() {
  difference() {
    cube([outer_x, outer_y, inner.z + base]);
    translate([wall, wall, base]) cube([inner.x, inner.y, inner.z + 1]);
  }
}

module lid() {
  // Printed upside down: flat top on the bed, lip pointing up.
  cube([outer_x, outer_y, base]);
  translate([wall + clearance, wall + clearance, base])
    difference() {
      cube([inner.x - 2 * clearance, inner.y - 2 * clearance, lip]);
      translate([wall, wall, -0.5])
        cube([inner.x - 2 * clearance - 2 * wall,
              inner.y - 2 * clearance - 2 * wall, lip + 1]);
    }
}

if (show_box) box();
if (show_lid) translate([outer_x + 8, 0, 0]) lid();
