import pygame, sys, math
import planetarybody

SIM_SPEED = 30.0
pygame.init()
screen = pygame.display.set_mode((1920, 1080), pygame.FULLSCREEN)
pygame.display.set_caption('Planet')
(width, height) = pygame.display.get_window_size()
print("Debug: ",width, height)
clock = pygame.time.Clock()
zoom = 1
Maximized = True

space = pygame.Surface((width, height))

bodies = set()
Sun = planetarybody.star(space, "yellow", 500, 200, (width//2, height//2), (0, 0), (width, height))
Earth = planetarybody.planet(space, "blue", 300, 100, (width//2 - 300, height//2 - 300), (-8, 4), (width, height))
Mercury = planetarybody.planet(space, "white", 50, 30, (width//2 + 300, height//2 + 300), (-4.6, 4), (width, height))
bodies.update([Sun, Earth, Mercury])

Running = True
Camera_pos = (width//2, height//2)
changing_cam = False
Paused = True


def world_to_screen(x, y, camera_pos, zoom, screen_w, screen_h):
    sx = (x - camera_pos[0]) * zoom + screen_w // 2
    sy = (y - camera_pos[1]) * zoom + screen_h // 2
    return int(sx), int(sy)

def safe_spawn(x, y, bodies, radius=40):
    for body in bodies:
        dx = body.x - x
        dy = body.y - y
        if math.sqrt(dx**2 + dy**2) <= body.radius + radius:
            return None
    return planetarybody.planet(space, "green", 80, radius, (x, y), (1, 1), (width, height))

def spawn_circular(planet_class, surface, color, mass, radius, pos, star_pos, star_mass, G=1.0):
    dx = pos[0] - star_pos[0]
    dy = pos[1] - star_pos[1]
    r = math.hypot(dx, dy)
    speed = math.sqrt(G * star_mass / r)
    ux, uy = dx / r, dy / r
    vx, vy = -uy * speed, ux * speed
    return planet_class(surface, color, mass, radius, pos, (vx, vy), (width, height))

while Running:
    clock.tick(60)
    for event in pygame.event.get():
        if event.type == pygame.QUIT:
            Running = False
        elif event.type == pygame.MOUSEBUTTONDOWN and event.button == 1:
            # convert screen click -> world coords
            world_x = (event.pos[0] - screen.get_width()//2) / zoom + Camera_pos[0]
            world_y = (event.pos[1] - screen.get_height()//2) / zoom + Camera_pos[1]

            # check if SHIFT is held for circular-orbit spawn
            mods = pygame.key.get_mods()
            shift_down = bool(mods & pygame.KMOD_SHIFT)

            if shift_down and 'Sun' in globals():
                # spawn a circular-orbit planet around your Sun
                # tune: color, mass, radius as you like
                candidate = spawn_circular(planetarybody.planet, space, "cyan",
                                        mass=60, radius=30,
                                        pos=(world_x, world_y),
                                        star_pos=(Sun.x, Sun.y),
                                        star_mass=Sun.mass,
                                        G=10.0)   # match your sim's G
                # still check safe spawn so we don't overlap things
                if candidate and safe_spawn(world_x, world_y, bodies, radius=candidate.radius):
                    bodies.add(candidate)
            else:
                # regular free spawn (no circular velocity)
                new_planet = safe_spawn(world_x, world_y, bodies, radius=40)
                if new_planet:
                    bodies.add(new_planet)
        elif event.type == pygame.MOUSEBUTTONDOWN and (event.button == 2 or event.button == 3):
            changing_cam = True
            pygame.mouse.get_rel()
        elif event.type == pygame.MOUSEBUTTONUP and (event.button == 2 or event.button == 3):
            changing_cam = False
        elif event.type == pygame.MOUSEWHEEL:
            zoom = min(zoom * 1.2, 10) if event.y > 0 else max(zoom / 1.2, 0.1)
        elif event.type == pygame.KEYDOWN:
            if event.key == pygame.K_q:
                Running = False
            elif event.key == pygame.K_k:
                SIM_SPEED*=1.2
            elif event.key == pygame.K_l:
                SIM_SPEED/=1.2
            elif event.key == pygame.K_SPACE:
                Paused = not Paused
            elif event.key == pygame.K_f:
                pygame.display.toggle_fullscreen()
                Maximized = not Maximized

    screen.fill((0, 0, 0))

    if not Paused:
        for body in bodies:
            others = [b for b in bodies if b is not body]
            body.move_real(others, dt=clock.get_time()/1000.0*SIM_SPEED)

    for body in bodies:
        body.draw(screen, Camera_pos, zoom, screen.get_width(), screen.get_height())
        body.draw_path(screen, Camera_pos, zoom, screen.get_width(), screen.get_height())

    to_remove_all = set()
    for body in list(bodies):
        if body in to_remove_all:
            continue
        others = [b for b in bodies if b is not body and b not in to_remove_all]
        losers = body.merge(*others)
        if losers:
            to_remove_all.update(losers)
    bodies.difference_update(to_remove_all)

    if changing_cam:
        dx, dy = pygame.mouse.get_rel()
        Camera_pos = (Camera_pos[0] - dx/zoom, Camera_pos[1] - dy/zoom)

    pygame.display.flip()

pygame.quit()
sys.exit()