import glob
import os

files = glob.glob('/home/majek/Orvix-Software/orvix-api/src/test/java/com/orvix/api/**/*.java', recursive=True)

for file in files:
    with open(file, 'r') as f:
        content = f.read()

    new_content = content.replace(
        '"hash", LocalDateTime.now()',
        '"hash", com.orvix.api.identity.entity.Role.ENGINEER, LocalDateTime.now()'
    )
    new_content = new_content.replace(
        'jwtService.generateToken(engineerA.getId())',
        'jwtService.generateToken(engineerA)'
    )
    new_content = new_content.replace(
        'jwtService.generateToken(engineerB.getId())',
        'jwtService.generateToken(engineerB)'
    )
    new_content = new_content.replace(
        'jwtService.generateToken(user.getId())',
        'jwtService.generateToken(user)'
    )
    
    if new_content != content:
        with open(file, 'w') as f:
            f.write(new_content)
        print(f"Fixed {file}")
