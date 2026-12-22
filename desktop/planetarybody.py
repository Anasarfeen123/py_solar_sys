# planetarybody.py
import pygame
import math

class planet:
    def __init__(self, screen, color, mass, radius, position: tuple, velocity: tuple, screen_size) -> None:
        self.screen = screen
        # name for simple type checks
        self.name = "planet"
        self.screen_size = screen_size

        # physics
        self.mass = float(mass)
        self.radius = float(radius)
        # assume initial density from provided mass & radius and keep it constant for merges
        self.density = self.mass / (math.pi * (self.radius ** 2))

        # color: accept either a pygame color name or an rgb tuple
        if isinstance(color, str):
            # pygame.Color will parse names like "red" or hex strings, and tuples too
            self.color = pygame.Color(color)
        else:
            # convert any sequence to a pygame.Color
            self.color = pygame.Color(int(color[0]), int(color[1]), int(color[2]))

        # state
        self.x = float(position[0])
        self.y = float(position[1])
        self.velx = float(velocity[0])
        self.vely = float(velocity[1])

        # trajectory
        self.path = []
        self.max_path_length = 200

        self.age = 0  # frames since spawn

    def __repr__(self):
        return f"<{self.name} mass={self.mass:.1f} r={self.radius:.1f} pos=({self.x:.1f},{self.y:.1f})>"

    def draw(self, screen, camera_pos, zoom, screen_w, screen_h):
        sx = (self.x - camera_pos[0]) * zoom + screen_w // 2
        sy = (self.y - camera_pos[1]) * zoom + screen_h // 2
        # draw filled circle; ensure radius at least 1 pixel
        pygame.draw.circle(screen, self.color, (int(sx), int(sy)), max(1, int(self.radius * zoom)))

    def get_acceleration(self, bodies, G=10.0, softening=2.0):
        """
        Compute acceleration (ax, ay) on this body due to *bodies*.
        softening avoids singularities when r->0.
        """
        ax_total = 0.0
        ay_total = 0.0
        for body in bodies:
            if body is self:
                continue
            dx = body.x - self.x
            dy = body.y - self.y
            r2 = dx * dx + dy * dy
            # add softening term (eps^2)
            r2_soft = r2 + softening * softening
            # avoid division by zero and skip if overlapped exactly
            if r2_soft == 0:
                continue
            inv_r = 1.0 / math.sqrt(r2_soft)
            # gravitational acceleration magnitude: G * m_other / r^2 (with softening)
            a_mag = G * body.mass * (inv_r * inv_r)
            ax_total += a_mag * (dx * inv_r)
            ay_total += a_mag * (dy * inv_r)
        return ax_total, ay_total

    def move_real(self, bodies, dt=0.1, G=10.0, softening=2.0):
        """
        Semi-implicit (symplectic) Euler integrator:
        v += a * dt
        x += v * dt
        This is stable-ish for toy sims and cheap. If you want higher accuracy,
        compute accelerations for all bodies, then use Velocity-Verlet (I provided a hook).
        - bodies: iterable of other bodies (including stars)
        - dt: seconds per step (use clock.get_time()/1000.0 in main loop)
        """
        self.age += 1

        ax, ay = self.get_acceleration(bodies, G=G, softening=softening)

        # integrate
        self.velx += ax * dt
        self.vely += ay * dt
        self.x += self.velx * dt
        self.y += self.vely * dt

        # maintain path (for drawing)
        self.path.append((self.x, self.y))
        if len(self.path) > self.max_path_length:
            # keep it trimmed
            self.path = self.path[-self.max_path_length :]

    def detect_collision(self, *bodies):
        """
        Return list of bodies colliding with self (excluding self).
        Uses simple circle overlap test.
        """
        collided = []
        for body in bodies:
            if body is self:
                continue
            dx = body.x - self.x
            dy = body.y - self.y
            r = math.hypot(dx, dy)
            if r <= (self.radius + body.radius):
                collided.append(body)
        return collided if collided else None

    def merge(self, *bodies):
        """
        Merge colliding bodies into self according to mass conservation and momentum conservation.
        Returns list of bodies that should be removed from the simulation.
        Rules:
         - if this touches a star and self isn't a star -> self removed (handled by caller)
         - if this is a star and it touches planet -> planet removed and star absorbs mass
         - otherwise two planets merge into one (self absorbs others)
        """
        bodies_n = self.detect_collision(*bodies)
        to_remove = []

        if not bodies_n:
            return []

        for body in bodies_n:
            # avoid very new bodies merging (gives them a grace period to spawn)
            if self.age < 30 or body.age < 30:
                continue

            if body.name == "star" and self.name != "star":
                # if we collided with a star and we are not a star, indicate self should be removed
                return [self]
            elif self.name == "star" and body.name != "star":
                # star absorbs planet
                total_mass = self.mass + body.mass
                # conserve momentum -> new velocity of combined body (star)
                self.velx = (self.velx * self.mass + body.velx * body.mass) / total_mass
                self.vely = (self.vely * self.mass + body.vely * body.mass) / total_mass
                self.mass = total_mass
                # radius using constant density assumption
                self.radius = math.sqrt(self.mass / (math.pi * self.density))
                to_remove.append(body)
            else:
                # planet-planet merge: absorb into self
                total_mass = self.mass + body.mass
                self.velx = (self.velx * self.mass + body.velx * body.mass) / total_mass
                self.vely = (self.vely * self.mass + body.vely * body.mass) / total_mass
                self.x = (self.x * self.mass + body.x * body.mass) / total_mass
                self.y = (self.y * self.mass + body.y * body.mass) / total_mass
                self.mass = total_mass
                # radius based on preserved density
                self.radius = math.sqrt(self.mass / (math.pi * self.density))
                to_remove.append(body)

        return to_remove

    def draw_path(self, screen, camera_pos, zoom, screen_w, screen_h, color=None, width=2):
        """
        Draw the last path points as a polyline. If you want better visuals / fading trails,
        draw onto a separate surface and fade that surface each frame (recommended).
        """
        if len(self.path) > 2:
            points = [((x - camera_pos[0]) * zoom + screen_w // 2,
                       (y - camera_pos[1]) * zoom + screen_h // 2)
                      for (x, y) in self.path]
            col = color if color is not None else (255, 50, 50)  # fallback red-ish
            pygame.draw.lines(screen, col, False, points, max(1, int(width)))

class star(planet):
    def __init__(self, screen, color, mass, radius, position: tuple, velocity: tuple, screen_size) -> None:
        super().__init__(screen, color, mass, radius, position, velocity, screen_size)
        self.name = "star"
        # optionally stars can have different density (bigger radius for same mass)
        # self.density *= 0.1   # uncomment to make stars puffier if desired
