pipeline {
    agent any

    options {
        timestamps()
        disableConcurrentBuilds()
        buildDiscarder(logRotator(numToKeepStr: '10'))
        timeout(time: 35, unit: 'MINUTES')
    }

    environment {
        DOCKER_HUB_NAMESPACE = credentials('dockerhub-namespace')
        BACKEND_IMAGE = "${DOCKER_HUB_NAMESPACE}/taskflow-backend"
        FRONTEND_IMAGE = "${DOCKER_HUB_NAMESPACE}/taskflow-frontend"
        TRIVY_CACHE_DIR = "${WORKSPACE}/.trivy-cache"
    }

    stages {
        stage('1. Source Code Checkout') {
            steps {
                checkout scm
                script {
                    env.IMAGE_TAG = "v${env.BUILD_NUMBER}-${(env.GIT_COMMIT ?: 'local').take(7)}"
                }
                script {
                    if (isUnix()) {
                        sh 'git log -n 1 --oneline'
                    } else {
                        bat 'git log -n 1 --oneline'
                    }
                }
            }
        }

        stage('2. Dependency Installation') {
            steps {
                script {
                    if (isUnix()) {
                        sh 'npm install --no-audit --no-fund'
                    } else {
                        bat 'npm install --no-audit --no-fund'
                    }
                }
            }
        }

        stage('3. Automated Testing, Typecheck & Build') {
            steps {
                script {
                    if (isUnix()) {
                        sh '''
                            set -eu
                            npm run lint
                            npm test
                            npm run build
                        '''
                    } else {
                        bat '''
                            @echo off
                            call npm run lint || exit /b 1
                            call npm test || exit /b 1
                            call npm run build || exit /b 1
                        '''
                    }
                }
            }
        }

        stage('4. Trivy Source & Dependency Scan') {
            steps {
                script {
                    if (isUnix()) {
                        sh '''
                            trivy fs --cache-dir "${TRIVY_CACHE_DIR}" \
                              --scanners vuln,misconfig,secret \
                              --severity HIGH,CRITICAL --exit-code 1 \
                              --ignorefile .trivyignore .
                        '''
                    } else {
                        bat '''
                            trivy fs --cache-dir "%TRIVY_CACHE_DIR%" --scanners vuln,misconfig,secret --severity HIGH,CRITICAL --exit-code 1 --ignorefile .trivyignore .
                        '''
                    }
                }
            }
        }

        stage('5. Docker Image Build') {
            steps {
                script {
                    if (isUnix()) {
                        sh '''
                            docker build -f devops/Dockerfile.backend -t "${BACKEND_IMAGE}:${IMAGE_TAG}" -t "${BACKEND_IMAGE}:latest" .
                            docker build -f devops/Dockerfile.frontend -t "${FRONTEND_IMAGE}:${IMAGE_TAG}" -t "${FRONTEND_IMAGE}:latest" .
                        '''
                    } else {
                        bat '''
                            docker build -f devops/Dockerfile.backend -t "%BACKEND_IMAGE%:%IMAGE_TAG%" -t "%BACKEND_IMAGE%:latest" .
                            if errorlevel 1 exit /b 1
                            docker build -f devops/Dockerfile.frontend -t "%FRONTEND_IMAGE%:%IMAGE_TAG%" -t "%FRONTEND_IMAGE%:latest" .
                        '''
                    }
                }
            }
        }

        stage('6. Trivy Docker Image Scan') {
            steps {
                script {
                    if (isUnix()) {
                        sh '''
                            trivy image --cache-dir "${TRIVY_CACHE_DIR}" --severity HIGH,CRITICAL --ignore-unfixed --exit-code 1 "${BACKEND_IMAGE}:${IMAGE_TAG}"
                            trivy image --cache-dir "${TRIVY_CACHE_DIR}" --severity HIGH,CRITICAL --ignore-unfixed --exit-code 1 "${FRONTEND_IMAGE}:${IMAGE_TAG}"
                        '''
                    } else {
                        bat '''
                            trivy image --cache-dir "%TRIVY_CACHE_DIR%" --severity HIGH,CRITICAL --ignore-unfixed --exit-code 1 "%BACKEND_IMAGE%:%IMAGE_TAG%"
                            if errorlevel 1 exit /b 1
                            trivy image --cache-dir "%TRIVY_CACHE_DIR%" --severity HIGH,CRITICAL --ignore-unfixed --exit-code 1 "%FRONTEND_IMAGE%:%IMAGE_TAG%"
                        '''
                    }
                }
            }
        }

        stage('7. Push Images to Docker Hub') {
            steps {
                withCredentials([usernamePassword(credentialsId: 'dockerhub-credentials', usernameVariable: 'DOCKER_USER', passwordVariable: 'DOCKER_PASS')]) {
                    script {
                        if (isUnix()) {
                            sh '''
                                set +x
                                echo "$DOCKER_PASS" | docker login -u "$DOCKER_USER" --password-stdin
                                docker push "${BACKEND_IMAGE}:${IMAGE_TAG}"
                                docker push "${BACKEND_IMAGE}:latest"
                                docker push "${FRONTEND_IMAGE}:${IMAGE_TAG}"
                                docker push "${FRONTEND_IMAGE}:latest"
                            '''
                        } else {
                            bat '''
                                @echo off
                                echo %DOCKER_PASS%| docker login -u "%DOCKER_USER%" --password-stdin
                                if errorlevel 1 exit /b 1
                                docker push "%BACKEND_IMAGE%:%IMAGE_TAG%" || exit /b 1
                                docker push "%BACKEND_IMAGE%:latest" || exit /b 1
                                docker push "%FRONTEND_IMAGE%:%IMAGE_TAG%" || exit /b 1
                                docker push "%FRONTEND_IMAGE%:latest" || exit /b 1
                            '''
                        }
                    }
                }
            }
        }

        stage('8. Automated Docker Compose Deployment') {
            steps {
                withCredentials([file(credentialsId: 'taskflow-prod-env', variable: 'PROD_ENV_FILE')]) {
                    script {
                        if (isUnix()) {
                            sh '''
                                set -eu
                                cp "$PROD_ENV_FILE" .env
                                docker compose pull
                                docker compose up -d --no-build --remove-orphans
                                rm -f .env
                            '''
                        } else {
                            bat '''
                                @echo off
                                copy /Y "%PROD_ENV_FILE%" .env >NUL
                                if errorlevel 1 exit /b 1
                                docker compose pull || exit /b 1
                                docker compose up -d --no-build --remove-orphans || exit /b 1
                                del /f /q .env
                            '''
                        }
                    }
                }
            }
        }

        stage('9. Post-Deployment Verification') {
            steps {
                script {
                    if (isUnix()) {
                        sh '''
                            set -eu
                            for i in $(seq 1 12); do
                              if curl -fsS http://localhost:3000/api/health >/dev/null && curl -fsS http://localhost:3000/api/ready >/dev/null; then
                                echo "Backend health and readiness verified."
                                break
                              fi
                              if [ "$i" -eq 12 ]; then
                                docker compose logs --tail=50
                                exit 1
                              fi
                              sleep 5
                            done
                            curl -fsSI http://localhost:8080/ >/dev/null
                        '''
                    } else {
                        bat '''
                            @echo off
                            powershell -NoProfile -ExecutionPolicy Bypass -Command "$ok=$false; for($i=0; $i -lt 12; $i++){ try { Invoke-RestMethod http://localhost:3000/api/health -TimeoutSec 5 | Out-Null; Invoke-RestMethod http://localhost:3000/api/ready -TimeoutSec 5 | Out-Null; $ok=$true; break } catch { Start-Sleep -Seconds 5 } }; if(-not $ok){ docker compose logs --tail=50; exit 1 }; try { Invoke-WebRequest http://localhost:8080/ -Method Head -TimeoutSec 10 | Out-Null } catch { exit 1 }"
                        '''
                    }
                }
            }
        }
    }

    post {
        always {
            script {
                if (isUnix()) {
                    sh 'docker logout || true; rm -f .env; docker image prune -f --filter "until=24h" || true'
                } else {
                    bat 'docker logout & if exist .env del /f /q .env & docker image prune -f --filter "until=24h"'
                }
            }
        }
        success {
            echo "Pipeline succeeded for build ${env.BUILD_NUMBER} (${env.IMAGE_TAG})."
        }
        failure {
            echo "Pipeline failed at build ${env.BUILD_NUMBER}. Review the failed stage logs."
        }
    }
}
